const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Availability = require('../models/Availability');
const Appointment = require('../models/Appointment');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ---- Faculty's own routes (declared before '/:id' routes so 'me' isn't read as an id) ----

router.get('/me/summary', allow('faculty'), async (req, res) => {
  const [row] = await Appointment.aggregate([
    { $match: { faculty: req.user._id, rating: { $exists: true } } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  res.json({ avgRating: row ? Number(row.avg.toFixed(2)) : null, ratingCount: row ? row.count : 0 });
});

router.get('/me/slots', allow('faculty'), async (req, res) => {
  const slots = await Availability.find({ faculty: req.user._id }).sort({ date: 1, startTime: 1 });
  res.json(slots);
});

router.post('/me/slots', allow('faculty'), async (req, res) => {
  const { date, startTime, endTime } = req.body;
  if (!DATE.test(date || '') || !TIME.test(startTime || '') || !TIME.test(endTime || '')) {
    return res.status(400).json({ message: 'Provide a valid date, start time and end time' });
  }
  if (endTime <= startTime) return res.status(400).json({ message: 'End time must be after start time' });
  if (new Date(`${date}T${startTime}`) < new Date()) {
    return res.status(400).json({ message: 'Cannot add a slot in the past' });
  }
  try {
    // Overlap check: any existing slot that intersects [startTime, endTime) on the same day.
    const overlap = await Availability.findOne({
      faculty: req.user._id, date, startTime: { $lt: endTime }, endTime: { $gt: startTime },
    });
    if (overlap) return res.status(409).json({ message: 'This overlaps with an existing slot' });
    const slot = await Availability.create({ faculty: req.user._id, date, startTime, endTime });
    res.status(201).json(slot);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Slot already exists' });
    throw e;
  }
});

router.delete('/me/slots/:id', allow('faculty'), async (req, res) => {
  const slot = await Availability.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!slot) return res.status(404).json({ message: 'Slot not found' });
  if (slot.isBooked) return res.status(409).json({ message: 'Booked slots cannot be deleted' });
  await slot.deleteOne();
  res.json({ message: 'Slot deleted' });
});

// ---- Student-facing routes ----

// List/search faculty by name or department, with average rating.
router.get('/', async (req, res) => {
  const { search } = req.query;
  const filter = { role: 'faculty' };
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: rx }, { department: rx }];
  }
  const faculty = await User.find(filter).select('name email department').sort({ name: 1 }).lean();
  const ratings = await Appointment.aggregate([
    { $match: { rating: { $exists: true } } },
    { $group: { _id: '$faculty', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const map = new Map(ratings.map((r) => [String(r._id), r]));
  res.json(
    faculty.map((f) => {
      const r = map.get(String(f._id));
      return { ...f, avgRating: r ? Number(r.avg.toFixed(2)) : null, ratingCount: r ? r.count : 0 };
    })
  );
});

// Open (unbooked, future) slots for one faculty member.
router.get('/:id/slots', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const today = new Date().toISOString().slice(0, 10);
  const slots = await Availability.find({ faculty: req.params.id, isBooked: false, date: { $gte: today } })
    .sort({ date: 1, startTime: 1 });
  const now = new Date();
  res.json(slots.filter((s) => new Date(`${s.date}T${s.startTime}`) > now));
});

module.exports = router;
