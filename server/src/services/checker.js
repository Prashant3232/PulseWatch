const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const { assertPublicUrl } = require('../utils/urlGuard');

// Sends one HTTP request and reports what happened. Never throws.
async function probe(monitor) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), monitor.timeoutMs);
  try {
    await assertPublicUrl(monitor.url); // re-checked on every probe (DNS can change)
    const res = await fetch(monitor.url, {
      method: monitor.method,
      signal: controller.signal,
      redirect: 'manual', // a 3xx counts as "up"; we never follow redirects into other hosts
      headers: { 'User-Agent': 'PulseWatch/1.0' },
    });
    const ok = monitor.expectedStatus
      ? res.status === monitor.expectedStatus
      : res.status >= 200 && res.status < 400;
    return {
      ok,
      statusCode: res.status,
      responseMs: Date.now() - started,
      error: ok ? null : `Unexpected status ${res.status}`,
    };
  } catch (err) {
    const error = err.name === 'AbortError'
      ? `Timed out after ${monitor.timeoutMs} ms`
      : err.status ? err.message : err.cause?.code || err.message;
    return { ok: false, statusCode: null, responseMs: Date.now() - started, error };
  } finally {
    clearTimeout(timer);
  }
}

// Runs a check, stores it, updates the monitor and opens/closes incidents.
async function runCheck(monitorId) {
  const monitor = await Monitor.findById(monitorId);
  if (!monitor) return null;

  const threshold = parseInt(process.env.FAILURE_THRESHOLD, 10) || 2;
  const result = await probe(monitor);
  await Check.create({ monitor: monitor._id, ...result });

  const previous = monitor.status;
  if (result.ok) {
    monitor.consecutiveFailures = 0;
    monitor.status = 'up';
  } else {
    monitor.consecutiveFailures += 1;
    // One failed request is not an outage: wait for `threshold` failures in a row.
    if (monitor.consecutiveFailures >= threshold) monitor.status = 'down';
  }
  monitor.lastCheckedAt = new Date();
  monitor.lastResponseMs = result.responseMs;
  monitor.lastStatusCode = result.statusCode;
  monitor.lastError = result.error;
  await monitor.save();

  if (previous !== 'down' && monitor.status === 'down') {
    await Incident.create({ monitor: monitor._id, owner: monitor.owner, reason: result.error });
  } else if (previous === 'down' && monitor.status === 'up') {
    const incident = await Incident.findOne({ monitor: monitor._id, resolvedAt: null }).sort({ startedAt: -1 });
    if (incident) {
      incident.resolvedAt = new Date();
      incident.durationMs = incident.resolvedAt - incident.startedAt;
      await incident.save();
    }
  }
  return { monitor, result };
}

module.exports = { probe, runCheck };
