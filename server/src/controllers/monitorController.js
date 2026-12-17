const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { assertPublicUrl } = require('../utils/urlGuard');
const { runCheck } = require('../services/checker');

const MAX_MONITORS = parseInt(process.env.MAX_MONITORS_PER_USER, 10) || 25;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const csvValue = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;

async function findOwned(req) {
  const monitor = await Monitor.findOne({ _id: req.params.id, owner: req.user._id });
  if (!monitor) throw new ApiError(404, 'Monitor not found');
  return monitor;
}

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 50);
  const filter = { owner: req.user._id };

  const { status, q } = req.query;
  if (status === 'paused') filter.isPaused = true;
  else if (['up', 'down', 'pending'].includes(status)) Object.assign(filter, { status, isPaused: false });
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 100)), 'i');
    filter.$or = [{ name: rx }, { url: rx }];
  }

  const [items, total] = await Promise.all([
    Monitor.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Monitor.countDocuments(filter),
  ]);

  // Attach the latest checks so the UI can draw each monitor's heartbeat strip.
  const withRecent = await Promise.all(
    items.map(async (m) => {
      const recent = await Check.find({ monitor: m._id })
        .sort({ createdAt: -1 }).limit(40).select('ok responseMs createdAt -_id').lean();
      return { ...m, recent: recent.reverse() };
    })
  );
  res.json({ items: withRecent, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

exports.create = asyncHandler(async (req, res) => {
  if ((await Monitor.countDocuments({ owner: req.user._id })) >= MAX_MONITORS) {
    throw new ApiError(400, `Monitor limit reached (${MAX_MONITORS})`);
  }
  await assertPublicUrl(req.body.url);
  const monitor = await Monitor.create({ ...req.body, owner: req.user._id, nextCheckAt: new Date() });
  res.status(201).json({ monitor });
});

exports.getOne = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [agg, checks, incidents] = await Promise.all([
    Check.aggregate([
      { $match: { monitor: monitor._id, createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: 1 }, up: { $sum: { $cond: ['$ok', 1, 0] } }, avg: { $avg: '$responseMs' } } },
    ]),
    Check.find({ monitor: monitor._id }).sort({ createdAt: -1 }).limit(60).lean(),
    Incident.find({ monitor: monitor._id }).sort({ startedAt: -1 }).limit(10).lean(),
  ]);

  const a = agg[0];
  res.json({
    monitor,
    stats: {
      checks24h: a ? a.total : 0,
      uptime24h: a ? Math.round((a.up / a.total) * 10000) / 100 : null,
      avgResponseMs24h: a ? Math.round(a.avg) : null,
    },
    checks: checks.reverse(),
    incidents,
  });
});

exports.exportChecks = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  const checks = await Check.find({ monitor: monitor._id }).sort({ createdAt: -1 }).limit(100).lean();
  const columns = ['createdAt', 'ok', 'statusCode', 'responseMs', 'error'];
  const rows = checks.map((check) => columns.map((column) => csvValue(
    column === 'createdAt' ? check.createdAt.toISOString() : check[column]
  )).join(','));
  const csv = [columns.join(','), ...rows].join('\r\n');

  res
    .type('text/csv')
    .attachment(`monitor-${monitor._id}-checks.csv`)
    .send(csv);
});

exports.update = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  if (req.body.url && req.body.url !== monitor.url) await assertPublicUrl(req.body.url);
  Object.assign(monitor, req.body);
  if (req.body.intervalSec || req.body.url) monitor.nextCheckAt = new Date(); // re-check soon
  await monitor.save();
  res.json({ monitor });
});

exports.setPaused = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  monitor.isPaused = req.body.isPaused;
  if (!monitor.isPaused) monitor.nextCheckAt = new Date();
  await monitor.save();
  res.json({ monitor });
});

exports.checkNow = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  const out = await runCheck(monitor._id);
  await Monitor.updateOne({ _id: monitor._id }, { nextCheckAt: new Date(Date.now() + monitor.intervalSec * 1000) });
  res.json({ monitor: out.monitor, result: out.result });
});

exports.remove = asyncHandler(async (req, res) => {
  const monitor = await findOwned(req);
  await Promise.all([
    Check.deleteMany({ monitor: monitor._id }),
    Incident.deleteMany({ monitor: monitor._id }),
    monitor.deleteOne(),
  ]);
  res.status(204).end();
});
