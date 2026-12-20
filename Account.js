const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['Student', 'Instructor', 'Admin'], required: true },
  section: { type: String, default: '' },
  course: { type: String, default: 'Bachelor of Food Processing and Technology' },
  year: { type: String, default: 'Year 2' },
  studentId: { type: String, default: '' },
  age: { type: String, default: '' },
  birthday: { type: String, default: '' },
  sex: { type: String, default: 'Prefer not to say' },
  presentAddress: { type: String, default: '' },
  permanentAddress: { type: String, default: '' },
  phone: { type: String, default: '' },
  department: { type: String, default: '' },
  status: { type: String, enum: ['active', 'pending', 'rejected'], default: 'active' },
  createdAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'accounts'
});

module.exports = mongoose.model('Account', accountSchema);
