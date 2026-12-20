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

const assignmentSchema = new mongoose.Schema({
  classCode: { type: String, required: true, uppercase: true },
  title: { type: String, required: true },
  instructions: { type: String, required: true },
  points: { type: Number, required: true },
  posted: { type: Date, default: Date.now },
  due: { type: Date },
  attachments: [attachmentSchema],
  comments: [commentSchema],
  grades: { type: Map, of: Number, default: {} } // Map of studentName/email -> score
}, {
  timestamps: true,
  collection: 'assignments'
});

module.exports = mongoose.model('Assignment', assignmentSchema);
