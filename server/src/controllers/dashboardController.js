const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');

exports.summary = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const monitors = await Monitor.find({ owner }).select('status isPaused').lean();
  const counts = { total: monitors.length, up: 0, down: 0, pending: 0, paused: 0 };
  for (const m of monitors) counts[m.isPaused ? 'paused' : m.status] += 1;

  const [agg, openIncidents, recentIncidents] = await Promise.all([
    Check.aggregate([
      { $match: { monitor: { $in: monitors.map((m) => m._id) }, createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: 1 }, up: { $sum: { $cond: ['$ok', 1, 0] } }, avg: { $avg: '$responseMs' } } },
    ]),
    Incident.countDocuments({ owner, resolvedAt: null }),
    Incident.find({ owner }).sort({ startedAt: -1 }).limit(5).populate('monitor', 'name').lean(),
  ]);

  const a = agg[0];
  res.json({
    counts,
    uptime24h: a ? Math.round((a.up / a.total) * 10000) / 100 : null,
    avgResponseMs24h: a ? Math.round(a.avg) : null,
    openIncidents,
    recentIncidents,
  });
});
