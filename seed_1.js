require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const Account = require('./models/Account');
const Classroom = require('./models/Classroom');
const Announcement = require('./models/Announcement');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');

const seedDatabase = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await connectDB();

    console.log('Clearing existing data...');
    await Account.deleteMany({});
    await Classroom.deleteMany({});
    await Announcement.deleteMany({});
    await Assignment.deleteMany({});
    await Submission.deleteMany({});

    console.log('Seeding accounts...');
    const accounts = await Account.insertMany([
      {
        name: 'Admin',
        email: 'admin@agriscan.com',
        password: 'admin123',
        role: 'Admin',
        status: 'active',
        department: 'System Administration'
      },
      {
        name: 'Instructor',
        email: 'instructor@agriscan.com',
        password: 'instructor123',
        role: 'Instructor',
        status: 'active',
        department: 'Crop Science'
      },
      {
        name: 'Jean',
        email: 'student@agriscan.com',
        password: 'student123',
        role: 'Student',
        status: 'active',
        section: '2C'
      },
      {
        name: 'Prof. Maria Santos',
        email: 'maria.santos@claveria.edu.ph',
        password: 'instructor123',
        role: 'Instructor',
        status: 'pending',
        department: 'Agroforestry Sciences'
      },
      {
        name: 'Dr. Jose Mercado',
        email: 'j.mercado@claveria.edu.ph',
        password: 'instructor123',
        role: 'Instructor',
        status: 'pending',
        department: 'Plant Pathology'
      },
      {
        name: 'Dr. Elena Reyes',
        email: 'elena.reyes@claveria.edu.ph',
        password: 'instructor123',
        role: 'Instructor',
        status: 'active',
        department: 'Forestry Dept'
      },
      {
        name: 'Prof. Carlos Tan',
        email: 'carlos.tan@claveria.edu.ph',
        password: 'instructor123',
        role: 'Instructor',
        status: 'active',
        department: 'Crop Science'
      }
    ]);

    console.log(`Successfully seeded ${accounts.length} accounts.`);

    console.log('Seeding classrooms...');
    const classrooms = await Classroom.insertMany([
      {
        name: 'AGRI 101 - Intro to Crop Science',
        section: '2C',
        instructor: 'Instructor',
        code: 'AGRI101',
        students: ['Jean', 'student@agriscan.com']
      },
      {
        name: 'HORT 202 - Plant Pathology Laboratory',
        section: '2C',
        instructor: 'Instructor',
        code: 'HORT202',
        students: ['Jean', 'student@agriscan.com']
      }
    ]);
    console.log(`Successfully seeded ${classrooms.length} classrooms.`);

    console.log('Seeding announcements...');
    const announcements = await Announcement.insertMany([
      {
        classCode: 'AGRI101',
        text: 'Welcome to AGRI 101! Please review the syllabus and prepare your scanning kits for field lab activities.',
        date: new Date()
      },
      {
        classCode: 'HORT202',
        text: 'Field trip scheduled for next Friday at the Claveria Field Lab. Bring your specimen collection kits.',
        date: new Date()
      }
    ]);
    console.log(`Successfully seeded ${announcements.length} announcements.`);

    console.log('Seeding assignments...');
    const assignments = await Assignment.insertMany([
      {
        classCode: 'AGRI101',
        title: 'Leaf Specimen Scan & Log',
        instructions: 'Scan 3 different crop leaves in your field plot and submit your diagnosis logs with photos.',
        points: 100,
        due: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ]);
    console.log(`Successfully seeded ${assignments.length} assignments.`);

    console.log('Seeding submissions...');
    const submissions = await Submission.insertMany([
      {
        species: 'Corn',
        disease: 'Common Rust',
        severity: 'Moderate',
        part: 'Leaf',
        location: 'Plot 4, Claveria Field Lab',
        remarks: 'Reddish-brown pustules observed on upper leaf surface.',
        studentName: 'Jean',
        studentEmail: 'student@agriscan.com',
        section: '2C',
        status: 'pending'
      }
    ]);
    console.log(`Successfully seeded ${submissions.length} submissions.`);

    console.log('\nDatabase seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();
