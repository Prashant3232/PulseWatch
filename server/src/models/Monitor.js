const mongoose = require('mongoose');

const monitorSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    url: { type: String, required: true, trim: true },
    method: { type: String, enum: ['GET', 'HEAD'], default: 'GET' },
    intervalSec: { type: Number, enum: [30, 60, 300, 600], default: 60 },
    timeoutMs: { type: Number, default: 8000, min: 1000, max: 30000 },
    expectedStatus: { type: Number, default: null }, // null = any 2xx/3xx counts as up
    isPaused: { type: Boolean, default: false },

    // Live state, updated by the checker
    status: { type: String, enum: ['pending', 'up', 'down'], default: 'pending' },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: Date,
    lastResponseMs: Number,
    lastStatusCode: Number,
    lastError: String,
    nextCheckAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Scheduler query: "which active monitors are due?"
monitorSchema.index({ isPaused: 1, nextCheckAt: 1 });

module.exports = mongoose.model('Monitor', monitorSchema);
