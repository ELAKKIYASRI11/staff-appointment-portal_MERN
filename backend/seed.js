// Creates demo data: 1 admin, 5 faculty, 10 students, and a few slots.
// Run once with: npm run seed   (it clears existing data first)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Availability = require('./models/Availability');
const Appointment = require('./models/Appointment');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User.deleteMany(), Availability.deleteMany(), Appointment.deleteMany()]);

  await User.create({ name: 'Portal Admin', email: 'admin@college.edu', password: 'admin123', role: 'admin' });

  const depts = ['CSE', 'ECE', 'EEE', 'MECH', 'IT'];
  const faculty = [];
  for (let i = 0; i < 5; i++) {
    faculty.push(await User.create({
      name: `Dr. Faculty ${i + 1}`, email: `faculty${i + 1}@college.edu`,
      password: 'faculty123', role: 'faculty', department: depts[i],
    }));
  }
  for (let i = 1; i <= 10; i++) {
    await User.create({ name: `Student ${i}`, email: `student${i}@college.edu`, password: 'student123', role: 'student', department: 'CSE' });
  }

  // Three slots for each faculty member over the next 3 days.
  for (const f of faculty) {
    for (let d = 1; d <= 3; d++) {
      const date = new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
      await Availability.create({ faculty: f._id, date, startTime: '10:00', endTime: '10:30' });
      await Availability.create({ faculty: f._id, date, startTime: '14:00', endTime: '14:30' });
    }
  }

  console.log('Seeded. Logins:');
  console.log('  admin    -> admin@college.edu / admin123   (use the Admin Login page)');
  console.log('  faculty  -> faculty1@college.edu ... faculty5@college.edu / faculty123');
  console.log('  student  -> student1@college.edu ... student10@college.edu / student123');
  await mongoose.disconnect();
})();
