const mongoose = require('mongoose');

const classroomSchema = new mongoose.Schema({
  name: { type: String, required: true },
  section: { type: String, default: '' },
  instructor: { type: String, required: true },
  code: { type: String, required: true, unique: true, uppercase: true },
  students: [{ type: String }], // Array of student names or emails
  createdAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'classrooms'
});

module.exports = mongoose.model('Classroom', classroomSchema);
