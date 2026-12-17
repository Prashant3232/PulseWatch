const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.disconnect);

describe('Auth API', () => {
  test('registers a user and returns a token (no password in response)', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'Password123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('asha@example.com'); // normalised to lowercase
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects invalid registration data with field-level errors', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field).sort()).toEqual(['email', 'name', 'password']);
  });

  test('rejects duplicate emails with 409', async () => {
    await db.registerUser(request, app);
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Other', email: 'test@example.com', password: 'Password123' });
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials and rejects wrong ones', async () => {
    await db.registerUser(request, app);
    const ok = await request(app).post('/api/auth/login').send({ email: 'test@example.com', password: 'Password123' });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: 'test@example.com', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
  });

  test('protects routes: no token -> 401, valid token -> 200', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const { token } = await db.registerUser(request, app);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('test@example.com');
  });
});
