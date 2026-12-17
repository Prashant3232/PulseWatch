// Demo data: node src/seed.js   (login: demo@pulsewatch.dev / Demo@1234)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Monitor = require('./models/Monitor');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await User.deleteOne({ email: 'demo@pulsewatch.dev' });
  const user = await User.create({ name: 'Demo User', email: 'demo@pulsewatch.dev', password: 'Demo@1234' });
  await Monitor.insertMany([
    { name: 'GitHub', url: 'https://github.com', intervalSec: 30 },
    { name: 'Cloudflare', url: 'https://www.cloudflare.com', intervalSec: 60 },
    { name: 'Example.com', url: 'https://example.com', intervalSec: 60 },
    { name: 'Always failing (demo)', url: 'https://httpbin.org/status/500', intervalSec: 30 },
  ].map((m) => ({ ...m, owner: user._id })));
  console.log('Seeded. Login: demo@pulsewatch.dev / Demo@1234');
  await mongoose.disconnect();
})();
