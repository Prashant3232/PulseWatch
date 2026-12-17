const mongoose = require('mongoose');

const checkSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
  ok: { type: Boolean, required: true },
  statusCode: Number,
  responseMs: Number,
  error: String,
  createdAt: { type: Date, default: Date.now },
});

checkSchema.index({ monitor: 1, createdAt: -1 });
// History is kept for 7 days, then MongoDB removes it automatically (TTL index).
checkSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

module.exports = mongoose.model('Check', checkSchema);
