const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const sign = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const payload = (user) => ({
  token: sign(user),
  user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department },
});

// Public registration: only students and faculty. Admins are created by the seed script.
router.post('/register', async (req, res) => {
  const { name, email, password, role, department } = req.body;
  if (!name || !email || !password || !role) return res.status(400).json({ message: 'All fields are required' });
  if (!['student', 'faculty'].includes(role)) return res.status(400).json({ message: 'Invalid role' });
  if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  if (role === 'faculty' && !department) return res.status(400).json({ message: 'Department is required for faculty' });

  if (await User.findOne({ email: email.toLowerCase() })) {
    return res.status(409).json({ message: 'Email already registered' });
  }
  const user = await User.create({ name, email, password, role, department });
  res.status(201).json(payload(user));
});

async function login(req, res, allowedRoles) {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
  const user = await User.findOne({ email: email.toLowerCase() });
  // Same message for both failures so attackers can't tell which part was wrong.
  if (!user || !(await user.matchPassword(password)) || !allowedRoles.includes(user.role)) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  res.json(payload(user));
}

router.post('/login', (req, res) => login(req, res, ['student', 'faculty']));
router.post('/admin-login', (req, res) => login(req, res, ['admin'])); // dedicated admin login

router.get('/me', protect, (req, res) => res.json(req.user));

module.exports = router;
