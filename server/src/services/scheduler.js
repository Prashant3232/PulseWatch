const Monitor = require('../models/Monitor');
const { runCheck } = require('./checker');

let timer = null;
let busy = false;

// Finds due monitors, "claims" each one (so two ticks never check the same monitor),
// then runs all claimed checks in parallel.
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const now = new Date();
    const due = await Monitor.find({ isPaused: false, nextCheckAt: { $lte: now } })
      .select('_id intervalSec nextCheckAt').limit(50).lean();

    const claimed = [];
    for (const m of due) {
      // Atomic claim: only succeeds if nextCheckAt is still what we read.
      const res = await Monitor.updateOne(
        { _id: m._id, nextCheckAt: m.nextCheckAt },
        { $set: { nextCheckAt: new Date(now.getTime() + m.intervalSec * 1000) } }
      );
      if (res.modifiedCount === 1) claimed.push(m._id);
    }
    await Promise.allSettled(claimed.map((id) => runCheck(id)));
  } catch (err) {
    console.error('Scheduler tick failed:', err.message);
  } finally {
    busy = false;
  }
}

function start() {
  if (timer) return;
  const every = parseInt(process.env.SCHEDULER_TICK_MS, 10) || 5000;
  timer = setInterval(tick, every);
  tick();
  console.log(`Scheduler running (tick every ${every} ms)`);
}

function stop() {
  clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, tick };
