const http = require('http');
const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers');
const Monitor = require('../src/models/Monitor');
const Check = require('../src/models/Check');
const Incident = require('../src/models/Incident');
const { runCheck } = require('../src/services/checker');
const scheduler = require('../src/services/scheduler');

let server, port, mode = 'ok', owner;

beforeAll(async () => {
  await db.connect();
  server = http.createServer((req, res) => {
    if (mode === 'slow') return; // never answers -> timeout
    res.statusCode = mode === 'ok' ? 200 : 500;
    res.end('x');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
beforeEach(async () => {
  mode = 'ok';
  ({ user: owner } = await db.registerUser(request, app));
});
afterEach(db.clear);
afterAll(async () => { server.closeAllConnections?.(); server.close(); await db.disconnect(); });

const makeMonitor = (extra = {}) =>
  Monitor.create({ owner: owner.id, name: 'local', url: `http://127.0.0.1:${port}/`, timeoutMs: 1000, ...extra });

describe('Checker service', () => {
  test('marks a healthy monitor as up and stores the check', async () => {
    const m = await makeMonitor();
    const { monitor, result } = await runCheck(m._id);
    expect(result).toMatchObject({ ok: true, statusCode: 200 });
    expect(monitor.status).toBe('up');
    expect(await Check.countDocuments({ monitor: m._id })).toBe(1);
  });

  test('needs 2 consecutive failures to go down, then opens exactly one incident', async () => {
    const m = await makeMonitor();
    mode = 'error';
    expect((await runCheck(m._id)).monitor.status).toBe('pending'); // 1st failure: not down yet
    expect((await runCheck(m._id)).monitor.status).toBe('down');   // 2nd failure: down
    await runCheck(m._id);                                          // still down: no new incident
    expect(await Incident.countDocuments({ monitor: m._id })).toBe(1);
  });

  test('resolves the incident with a duration when the service recovers', async () => {
    const m = await makeMonitor();
    mode = 'error';
    await runCheck(m._id); await runCheck(m._id);
    mode = 'ok';
    const { monitor } = await runCheck(m._id);
    expect(monitor.status).toBe('up');
    const incident = await Incident.findOne({ monitor: m._id });
    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.durationMs).toBeGreaterThanOrEqual(0);
  });

  test('treats a timeout as a failure', async () => {
    const m = await makeMonitor({ timeoutMs: 1000 });
    mode = 'slow';
    const { result } = await runCheck(m._id);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/timed out/i);
  });

  test('honours expectedStatus', async () => {
    const m = await makeMonitor({ expectedStatus: 500 });
    mode = 'error';
    expect((await runCheck(m._id)).result.ok).toBe(true);
  });

  test('scheduler claims due monitors once and skips paused ones', async () => {
    const due = await makeMonitor({ nextCheckAt: new Date(Date.now() - 1000) });
    const paused = await makeMonitor({ isPaused: true, nextCheckAt: new Date(Date.now() - 1000) });
    await Promise.all([scheduler.tick(), scheduler.tick()]); // overlapping ticks must not double-check
    expect(await Check.countDocuments({ monitor: due._id })).toBe(1);
    expect(await Check.countDocuments({ monitor: paused._id })).toBe(0);
    expect((await Monitor.findById(due._id)).nextCheckAt.getTime()).toBeGreaterThan(Date.now());
  });
});
