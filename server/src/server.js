require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const scheduler = require('./services/scheduler');

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) {
  console.error('Missing MONGO_URI or JWT_SECRET. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

(async () => {
  await connectDB(MONGO_URI);
  const server = app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
  scheduler.start();

  const shutdown = async () => {
    scheduler.stop();
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
