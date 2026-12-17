const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers');
const { isPrivateIp } = require('../src/utils/urlGuard');
const Check = require('../src/models/Check');

let token;
const auth = (r) => r.set('Authorization', `Bearer ${token}`);

beforeAll(db.connect);
beforeEach(async () => { ({ token } = await db.registerUser(request, app)); });
afterEach(db.clear);
afterAll(db.disconnect);

const valid = { name: 'My API', url: 'https://example.com/health', intervalSec: 60 };

describe('Monitors API', () => {
  test('creates a monitor with defaults applied', async () => {
    const res = await auth(request(app).post('/api/monitors')).send({ name: 'Site', url: 'https://example.com' });
    expect(res.status).toBe(201);
    expect(res.body.monitor).toMatchObject({ method: 'GET', intervalSec: 60, status: 'pending', isPaused: false });
  });

  test('validates input (bad url, bad interval, empty name)', async () => {
    const res = await auth(request(app).post('/api/monitors')).send({ name: '', url: 'ftp://x.com', intervalSec: 7 });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.details.length).toBeGreaterThanOrEqual(3);
  });

  test('requires authentication', async () => {
    expect((await request(app).get('/api/monitors')).status).toBe(401);
  });

  test('lists with search, status filter and pagination', async () => {
    for (const name of ['Alpha', 'Beta', 'Gamma']) {
      await auth(request(app).post('/api/monitors')).send({ ...valid, name });
    }
    const search = await auth(request(app).get('/api/monitors?q=alp'));
    expect(search.body.items.map((m) => m.name)).toEqual(['Alpha']);
    const paged = await auth(request(app).get('/api/monitors?limit=2&page=2'));
    expect(paged.body).toMatchObject({ total: 3, pages: 2, page: 2 });
    expect(paged.body.items).toHaveLength(1);
    const pending = await auth(request(app).get('/api/monitors?status=pending'));
    expect(pending.body.total).toBe(3);
  });

  test('updates, pauses and deletes a monitor', async () => {
    const { body } = await auth(request(app).post('/api/monitors')).send(valid);
    const id = body.monitor._id;
    const upd = await auth(request(app).put(`/api/monitors/${id}`)).send({ name: 'Renamed' });
    expect(upd.body.monitor.name).toBe('Renamed');
    expect(upd.body.monitor.intervalSec).toBe(60); // partial update keeps other fields
    const paused = await auth(request(app).patch(`/api/monitors/${id}/pause`)).send({ isPaused: true });
    expect(paused.body.monitor.isPaused).toBe(true);
    expect((await auth(request(app).delete(`/api/monitors/${id}`))).status).toBe(204);
    expect((await auth(request(app).get(`/api/monitors/${id}`))).status).toBe(404);
  });

  test("a user cannot see or change another user's monitor", async () => {
    const { body } = await auth(request(app).post('/api/monitors')).send(valid);
    const other = await db.registerUser(request, app, { email: 'other@example.com' });
    const res = await request(app).get(`/api/monitors/${body.monitor._id}`).set('Authorization', `Bearer ${other.token}`);
    expect(res.status).toBe(404);
  });

  test('exports the latest 100 checks as CSV and enforces monitor ownership', async () => {
    const { body } = await auth(request(app).post('/api/monitors')).send(valid);
    const monitorId = body.monitor._id;
    const start = new Date('2025-01-01T00:00:00.000Z');
    await Check.insertMany(Array.from({ length: 105 }, (_, index) => ({
      monitor: monitorId,
      ok: index % 2 === 0,
      statusCode: 200,
      responseMs: index,
      error: index === 104 ? 'failed, "bad"' : `check-${index}`,
      createdAt: new Date(start.getTime() + index * 1000),
    })));

    const res = await auth(request(app).get(`/api/monitors/${monitorId}/export`));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toContain(`monitor-${monitorId}-checks.csv`);
    const lines = res.text.split('\r\n');
    expect(lines).toHaveLength(101);
    expect(lines[0]).toBe('createdAt,ok,statusCode,responseMs,error');
    expect(lines[1]).toContain('"2025-01-01T00:01:44.000Z","true","200","104","failed, ""bad"""');
    expect(lines[100]).toContain('"2025-01-01T00:00:05.000Z","false","200","5","check-5"');

    const other = await db.registerUser(request, app, { email: 'other@example.com' });
    const forbidden = await request(app)
      .get(`/api/monitors/${monitorId}/export`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(forbidden.status).toBe(404);
  });

  test('malformed id returns 400, not 500', async () => {
    expect((await auth(request(app).get('/api/monitors/not-an-id'))).status).toBe(400);
  });

  test('dashboard summary aggregates counts', async () => {
    await auth(request(app).post('/api/monitors')).send(valid);
    const res = await auth(request(app).get('/api/dashboard/summary'));
    expect(res.status).toBe(200);
    expect(res.body.counts).toMatchObject({ total: 1, pending: 1, up: 0, down: 0 });
  });
});

describe('SSRF guard', () => {
  test('isPrivateIp flags internal ranges only', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.9', '172.20.0.1', '169.254.169.254', '::1', 'fd00::1']) {
      expect(isPrivateIp(ip)).toBe(true);
    }
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1']) expect(isPrivateIp(ip)).toBe(false);
  });

  test('API refuses private targets when ALLOW_PRIVATE_TARGETS is off', async () => {
    process.env.ALLOW_PRIVATE_TARGETS = 'false';
    try {
      const res = await auth(request(app).post('/api/monitors')).send({ name: 'Meta', url: 'http://169.254.169.254/latest' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/private/i);
    } finally {
      process.env.ALLOW_PRIVATE_TARGETS = 'true';
    }
  });
});
