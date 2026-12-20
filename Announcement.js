const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  author: { type: String, required: true },
  text: { type: String, required: true },
  date: { type: Date, default: Date.now }
});

const attachmentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  fileUrl: { type: String, default: '' },
  bytesBase64: { type: String, default: null }
});

const announcementSchema = new mongoose.Schema({
  classCode: { type: String, required: true, uppercase: true },
  text: { type: String, required: true },
  date: { type: Date, default: Date.now },
  attachments: [attachmentSchema],
  comments: [commentSchema]
}, {
  timestamps: true,
  collection: 'announcements'
});

module.exports = mongoose.model('Announcement', announcementSchema);
