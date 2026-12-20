require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const nodemailer = require('nodemailer');
const connectDB = require('./config/db');

const Account = require('./models/Account');
const Classroom = require('./models/Classroom');
const Announcement = require('./models/Announcement');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const TreeCatalogEntry = require('./models/TreeCatalogEntry');
const ActivityLog = require('./models/ActivityLog');

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Connect to MongoDB
connectDB();

// EMAIL TRANSPORTER CONFIGURATION
let transporter;
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
} else {
  // Console logging transporter when SMTP credentials are not set in .env
  transporter = {
    sendMail: async (options) => {
      console.log(`\n=======================================================`);
      console.log(`[VERIFICATION EMAIL SENT TO]: ${options.to}`);
      console.log(`[SUBJECT]: ${options.subject}`);
      console.log(`[BODY]:\n${options.text}`);
      console.log(`=======================================================\n`);
      return { messageId: 'simulated-email-id' };
    }
  };
}

// In-memory verification code store with expiration
const verificationCodes = new Map();
const profileSessions = new Map();

const auditExcludedFields = new Set(['password', 'currentPassword', 'newPassword', 'code', 'bytesBase64', 'imageAsset']);
function auditValue(value) {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object') return Object.keys(value).filter((key) => key !== 'bytesBase64').slice(0, 30);
  if (typeof value === 'string') return value.length > 500 ? value.slice(0, 500) : value;
  return value;
}
function auditEntity(path) {
  if (path.includes('/auth/profile')) return 'account';
  if (path.includes('/auth/password')) return 'account';
  if (path.includes('tree-catalog')) return 'treeCatalog';
  if (path.includes('classrooms')) return 'classroom';
  if (path.includes('announcements')) return 'announcement';
  if (path.includes('assignments')) return 'assignment';
  if (path.includes('submissions')) return 'submission';
  if (path.includes('/auth/register')) return 'account';
  return 'record';
}
app.use((req, res, next) => {
  res.on('finish', () => {
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) || res.statusCode < 200 || res.statusCode >= 300) return;
    if (/auth\/(login|send-code|verify-code)/.test(req.path)) return;

    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
    const session = profileSessions.get(token);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const summary = {};
    for (const [key, value] of Object.entries(body)) {
      if (!auditExcludedFields.has(key)) summary[key] = auditValue(value);
    }
    const action = req.method === 'POST' ? (req.path.endsWith('/comments') ? 'comment_added' : 'created')
      : req.method === 'DELETE' ? 'deleted' : 'updated';
    const entityType = auditEntity(req.path);
    const entityId = req.params.id || req.params.code || (req.path.includes('/comments') ? req.path.split('/').at(-2) : '');
    const actorEmail = typeof body.author === 'string' ? body.author
      : typeof body.studentEmail === 'string' ? body.studentEmail : '';
    ActivityLog.create({
      actorId: session?.accountId || null,
      actorEmail,
      action,
      entityType,
      entityId,
      summary
    }).catch((err) => console.error('Could not write activity log:', err.message));
  });
  next();
});

function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';
  const session = profileSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (token) profileSessions.delete(token);
    return res.status(401).json({ message: 'Sign in as an administrator' });
  }
  Account.findById(session.accountId).then((account) => {
    if (!account || account.role !== 'Admin') return res.status(403).json({ message: 'Administrator access required' });
    req.accountId = account._id.toString();
    next();
  }).catch((err) => res.status(500).json({ error: err.message }));
}

function requireProfileSession(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';
  const session = profileSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (token) profileSessions.delete(token);
    return res.status(401).json({ message: 'Sign in again to update your profile' });
  }
  req.accountId = session.accountId;
  req.sessionToken = token;
  next();
}

// ----------------- API ROUTES ----------------- //

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'agriscan', timestamp: new Date() });
});

// ACCOUNTS / AUTH
app.post('/api/auth/send-code', async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ message: 'Email and code are required' });
    }
    const cleanEmail = email.toLowerCase().trim();

    const mailOptions = {
      from: '"AgriScan Verification" <no-reply@agriscan.com>',
      to: cleanEmail,
      subject: 'AgriScan - 6-Digit Email Verification Code',
      text: `Hello,\n\nYour 6-digit email verification code for AgriScan is: ${code}\n\nPlease enter this code in the app to complete your registration.\n\nThis code will expire in 10 minutes.\n\nThank you,\nAgriScan Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #1f4e22; border-radius: 10px; background-color: #f9fbf8;">
          <h2 style="color: #1f4e22; margin-top: 0;">AgriScan Email Verification</h2>
          <p style="font-size: 16px; color: #333;">Welcome to AgriScan! Your 6-digit verification code is:</p>
          <div style="text-align: center; margin: 25px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1f4e22; background: #e8f3e6; padding: 10px 20px; border-radius: 8px; border: 1px solid #3f8f2f;">
              ${code}
            </span>
          </div>
          <p style="font-size: 14px; color: #666;">This code is valid for 10 minutes. If you did not request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;" />
          <p style="font-size: 12px; color: #888; text-align: center;">AgriScan · Claveria Field Lab</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    verificationCodes.set(cleanEmail, {
      code: code.trim(),
      expiresAt: Date.now() + 10 * 60 * 1000
    });
    res.json({ message: 'Verification code sent successfully' });
  } catch (err) {
    console.error('Error sending verification email:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/verify-code', (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) {
    return res.status(400).json({ valid: false, message: 'Email and code are required' });
  }
  const cleanEmail = email.toLowerCase().trim();
  const entry = verificationCodes.get(cleanEmail);

  if (!entry) {
    return res.status(400).json({ valid: false, message: 'No verification code found. Please resend.' });
  }

  if (Date.now() > entry.expiresAt) {
    verificationCodes.delete(cleanEmail);
    return res.status(400).json({ valid: false, message: 'Verification code expired. Please request a new code.' });
  }

  if (entry.code !== code.trim()) {
    return res.status(400).json({ valid: false, message: 'Incorrect 6-digit verification code.' });
  }

  verificationCodes.delete(cleanEmail);
  res.json({ valid: true, message: 'Code verified successfully' });
});

// ACCOUNTS / AUTH
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const account = await Account.findOne({ email: email.toLowerCase().trim() });
    if (!account || account.password !== password) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const accessToken = crypto.randomBytes(32).toString('hex');
    profileSessions.set(accessToken, {
      accountId: account._id.toString(),
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
    const accountData = account.toObject();
    delete accountData.password;
    res.json({ ...accountData, accessToken });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const accountData = req.body;
    accountData.email = accountData.email.toLowerCase().trim();
    const existing = await Account.findOne({ email: accountData.email });
    if (existing) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    const newAccount = await Account.create(accountData);
    const safeAccount = newAccount.toObject();
    delete safeAccount.password;
    res.status(201).json(safeAccount);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/auth/profile', requireProfileSession, async (req, res) => {
  try {
    const account = await Account.findById(req.accountId);
    if (!account) return res.status(401).json({ message: 'Account no longer exists' });
    const fields = ['name', 'email', 'section', 'course', 'year', 'studentId', 'age', 'birthday', 'sex', 'presentAddress', 'permanentAddress', 'phone', 'department'];
    for (const field of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) account[field] = req.body[field];
    }
    account.email = account.email.toLowerCase().trim();
    await account.save();
    const accessToken = crypto.randomBytes(32).toString('hex');
    profileSessions.delete(req.sessionToken);
    profileSessions.set(accessToken, {
      accountId: account._id.toString(),
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
    const accountData = account.toObject();
    delete accountData.password;
    res.json({ ...accountData, accessToken });
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 500).json({ error: err.message });
  }
});

app.patch('/api/auth/password', requireProfileSession, async (req, res) => {
  try {
    const account = await Account.findById(req.accountId);
    const { currentPassword, newPassword } = req.body;
    if (!account || account.password !== currentPassword) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }
    account.password = newPassword;
    await account.save();
    res.json({ message: 'Password updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/accounts', async (req, res) => {
  try {
    const accounts = await Account.find().select('name email role section course year department status');
    res.json(accounts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// TREE CATALOG
app.get('/api/tree-catalog', async (req, res) => {
  try {
    const metadata = TreeCatalogEntry.db.collection('catalog_meta');
    const initialized = await metadata.findOne({ _id: 'tree_catalog_initialized' });
    if (!initialized) {
      const defaults = [
        { name: 'Mahogany', disease: 'Leaf Blight', genus: 'Swietenia' },
        { name: 'Falcataria', disease: 'Gall Rust', genus: 'Moluccana' },
        { name: 'Oak', disease: 'Armillaria Root Rot', genus: 'Quercus' },
      ];
      if (await TreeCatalogEntry.countDocuments() === 0) await TreeCatalogEntry.insertMany(defaults);
      await metadata.updateOne({ _id: 'tree_catalog_initialized' }, { $setOnInsert: { initializedAt: new Date() } }, { upsert: true });
    }
    res.json(await TreeCatalogEntry.find().sort({ name: 1 }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post('/api/tree-catalog', requireAdmin, async (req, res) => {
  try {
    const { name, genus, disease } = req.body;
    if (![name, genus, disease].every((value) => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ message: 'Tree species, genus, and disease are required' });
    }
    const entry = await TreeCatalogEntry.create({ name, genus, disease });
    res.status(201).json(entry);
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 500).json({ error: err.message });
  }
});

app.delete('/api/tree-catalog/:id', requireAdmin, async (req, res) => {
  try {
    const entry = await TreeCatalogEntry.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ message: 'Catalog entry not found' });
    res.json({ message: 'Catalog entry deleted' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// CLASSROOMS
app.get('/api/classrooms', async (req, res) => {
  try {
    const { instructor, student } = req.query;
    let query = {};
    if (instructor) query.instructor = instructor;
    if (student) query.students = student;
    const classrooms = await Classroom.find(query);
    res.json(classrooms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/classrooms', async (req, res) => {
  try {
    const classroom = await Classroom.create(req.body);
    res.status(201).json(classroom);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/classrooms/join', async (req, res) => {
  try {
    const { code, studentName } = req.body;
    const room = await Classroom.findOne({ code: code.trim().toUpperCase() });
    if (!room) return res.status(404).json({ message: 'Classroom not found' });
    if (room.students.includes(studentName)) {
      return res.json({ status: 'alreadyJoined', room });
    }
    room.students.push(studentName);
    await room.save();
    res.json({ status: 'joined', room });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/classrooms/:code/students', async (req, res) => {
  try {
    const room = await Classroom.findOneAndUpdate(
      { code: req.params.code.toUpperCase() },
      { $pull: { students: req.body.studentName } },
      { new: true }
    );
    if (!room) return res.status(404).json({ message: 'Classroom not found' });
    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ANNOUNCEMENTS
app.get('/api/announcements/:classCode', async (req, res) => {
  try {
    const posts = await Announcement.find({ classCode: req.params.classCode.toUpperCase() }).sort({ date: -1 });
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/announcements', async (req, res) => {
  try {
    const post = await Announcement.create(req.body);
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/announcements/:id/comments', async (req, res) => {
  try {
    const { author, text } = req.body;
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) return res.status(404).json({ message: 'Announcement not found' });
    announcement.comments.push({ author, text, date: new Date() });
    await announcement.save();
    res.json(announcement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ASSIGNMENTS
app.get('/api/assignments/:classCode', async (req, res) => {
  try {
    const work = await Assignment.find({ classCode: req.params.classCode.toUpperCase() }).sort({ posted: -1 });
    res.json(work);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/assignments', async (req, res) => {
  try {
    const assignment = await Assignment.create(req.body);
    res.status(201).json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/assignments/:id/comments', async (req, res) => {
  try {
    const { author, text } = req.body;
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    assignment.comments.push({ author, text, date: new Date() });
    await assignment.save();
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/assignments/:id/grades', async (req, res) => {
  try {
    const { grades } = req.body;
    const assignment = await Assignment.findByIdAndUpdate(
      req.params.id,
      { grades: grades || {} },
      { new: true }
    );
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// SUBMISSIONS (FIELD LOGS)
app.get('/api/submissions', async (req, res) => {
  try {
    const { email } = req.query;
    let query = {};
    if (email) query.studentEmail = email.toLowerCase().trim();
    const submissions = await Submission.find(query).sort({ createdAt: -1 });
    res.json(submissions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/submissions', async (req, res) => {
  try {
    const submission = await Submission.create(req.body);
    res.status(201).json(submission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/submissions/:id/grade', async (req, res) => {
  try {
    const { score, comment } = req.body;
    const submission = await Submission.findByIdAndUpdate(
      req.params.id,
      {
        score,
        comment,
        status: 'validated',
        gradedAt: new Date()
      },
      { new: true }
    );
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    res.json(submission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`AgriScan Express Server listening on port ${PORT}`);
  console.log(`Connected to MongoDB Database: agriscan`);
  console.log(`MongoDB Compass Connection URI: mongodb://127.0.0.1:27017/agriscan`);
  console.log(`=======================================================`);
});
