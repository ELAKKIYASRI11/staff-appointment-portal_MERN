const express = require('express');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Availability = require('../models/Availability');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const populate = [
  { path: 'student', select: 'name email department' },
  { path: 'faculty', select: 'name email department' },
  { path: 'slot', select: 'date startTime endTime' },
];

// Student books an appointment.
router.post('/', allow('student'), async (req, res) => {
  const { slotId, purpose } = req.body;
  if (!mongoose.isValidObjectId(slotId) || !purpose || !purpose.trim()) {
    return res.status(400).json({ message: 'Slot and purpose are required' });
  }
  const slot = await Availability.findById(slotId);
  if (!slot) return res.status(404).json({ message: 'Slot not found' });
  if (new Date(`${slot.date}T${slot.startTime}`) < new Date()) {
    return res.status(400).json({ message: 'This slot is in the past' });
  }

  // Atomic claim: only ONE request can flip isBooked from false to true.
  // This is what prevents two students from booking the same slot at the same moment.
  const claimed = await Availability.findOneAndUpdate({ _id: slotId, isBooked: false }, { isBooked: true }, { new: true });
  if (!claimed) return res.status(409).json({ message: 'Slot was just booked by someone else' });

  try {
    const appt = await Appointment.create({
      student: req.user._id, faculty: claimed.faculty, slot: claimed._id, purpose: purpose.trim(),
    });
    res.status(201).json(await appt.populate(populate));
  } catch (e) {
    await Availability.findByIdAndUpdate(slotId, { isBooked: false }); // roll back the claim
    throw e;
  }
});

// Appointments of the logged-in student or faculty.
router.get('/mine', allow('student', 'faculty'), async (req, res) => {
  const key = req.user.role === 'student' ? 'student' : 'faculty';
  const list = await Appointment.find({ [key]: req.user._id }).populate(populate).sort({ createdAt: -1 });
  res.json(list);
});

async function ownedByFaculty(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ message: 'Invalid id' }); return null; }
  const appt = await Appointment.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!appt) { res.status(404).json({ message: 'Appointment not found' }); return null; }
  return appt;
}

// Faculty accepts or rejects a Pending request.
router.patch('/:id/respond', allow('faculty'), async (req, res) => {
  const { action } = req.body;
  if (!['accept', 'reject'].includes(action)) return res.status(400).json({ message: 'Action must be accept or reject' });
  const appt = await ownedByFaculty(req, res);
  if (!appt) return;
  if (appt.status !== 'Pending') return res.status(409).json({ message: `Already ${appt.status}` });

  if (action === 'accept') {
    appt.status = 'Accepted';
  } else {
    appt.status = 'Rejected';
    await Availability.findByIdAndUpdate(appt.slot, { isBooked: false }); // release slot for others
  }
  // A responded request no longer needs escalation.
  if (appt.escalated) appt.escalationResolved = true;
  await appt.save();
  res.json(await appt.populate(populate));
});

// Faculty marks an Accepted appointment as Completed, with optional remarks.
router.patch('/:id/complete', allow('faculty'), async (req, res) => {
  const appt = await ownedByFaculty(req, res);
  if (!appt) return;
  if (appt.status !== 'Accepted') return res.status(409).json({ message: 'Only accepted appointments can be completed' });
  appt.status = 'Completed';
  if (req.body.remarks) appt.remarks = String(req.body.remarks).trim().slice(0, 500);
  await appt.save();
  res.json(await appt.populate(populate));
});

// Student rates a Completed appointment (once).
router.post('/:id/rate', allow('student'), async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be 1 to 5' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const appt = await Appointment.findOne({ _id: req.params.id, student: req.user._id });
  if (!appt) return res.status(404).json({ message: 'Appointment not found' });
  if (appt.status !== 'Completed') return res.status(409).json({ message: 'You can rate only completed appointments' });
  if (appt.rating) return res.status(409).json({ message: 'Already rated' });
  appt.rating = rating;
  await appt.save();
  res.json(await appt.populate(populate));
});

module.exports = router;
