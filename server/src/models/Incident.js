const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  startedAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null },
  durationMs: Number,
  reason: String,
});

module.exports = mongoose.model('Incident', incidentSchema);
