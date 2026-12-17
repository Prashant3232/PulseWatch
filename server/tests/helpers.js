const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

// Uses MONGO_URI_TEST if set (e.g. a local MongoDB), else an in-memory MongoDB.
exports.connect = async () => {
  const uri = process.env.MONGO_URI_TEST || (mongod = await MongoMemoryServer.create()).getUri();
  await mongoose.connect(uri);
};
exports.clear = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
};
exports.disconnect = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
};

exports.registerUser = async (request, app, overrides = {}) => {
  const body = { name: 'Test User', email: 'test@example.com', password: 'Password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, res };
};
