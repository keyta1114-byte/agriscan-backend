const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  species: { type: String, required: true },
  disease: { type: String, default: 'Not assessed' },
  severity: { type: String, required: true },
  part: { type: String, required: true },
  location: { type: String, default: '' },
  remarks: { type: String, default: '' },
  imageAsset: { type: String, default: null },
  studentName: { type: String, default: '' },
  studentEmail: { type: String, default: '', lowercase: true, trim: true },
  section: { type: String, default: '' },
  course: { type: String, default: '' },
  classCode: { type: String, default: '', uppercase: true },
  assignmentId: { type: String, default: '' },
  assignmentTitle: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'validated'], default: 'pending' },
  score: { type: Number, default: null },
  comment: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  gradedAt: { type: Date, default: null }
}, {
  timestamps: true,
  collection: 'submissions'
});

module.exports = mongoose.model('Submission', submissionSchema);
