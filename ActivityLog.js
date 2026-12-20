const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
  actorEmail: { type: String, default: '', lowercase: true, trim: true },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String, default: '' },
  summary: { type: mongoose.Schema.Types.Mixed, default: {} },
  occurredAt: { type: Date, default: Date.now, index: true }
}, {
  collection: 'activity_logs',
  versionKey: false
});

module.exports = mongoose.model('ActivityLog', activityLogSchema);
