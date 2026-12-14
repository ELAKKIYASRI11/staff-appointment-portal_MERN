const express = require('express');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const { protect, allow } = require('../middleware/auth');
const { runEscalationCheck } = require('../jobs/escalation');

const router = express.Router();
router.use(protect, allow('admin'));

router.get('/stats', async (req, res) => {
  const [total, byStatusRaw, portal, perFaculty, escalatedOpen] = await Promise.all([
    Appointment.countDocuments(),
    Appointment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { rating: { $exists: true } } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      { $group: { _id: '$faculty', total: { $sum: 1 }, avgRating: { $avg: '$rating' } } }, // $avg skips missing ratings
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'f' } },
      { $unwind: '$f' },
      { $project: { _id: 0, name: '$f.name', department: '$f.department', total: 1, avgRating: 1 } },
      { $sort: { total: -1 } },
    ]),
    Appointment.countDocuments({ escalated: true, escalationResolved: false }),
  ]);

  const byStatus = { Pending: 0, Accepted: 0, Rejected: 0, Completed: 0 };
  byStatusRaw.forEach((s) => (byStatus[s._id] = s.count));

  res.json({
    totalAppointments: total,
    byStatus,
    portalAvgRating: portal[0] ? Number(portal[0].avg.toFixed(2)) : null,
    perFaculty: perFaculty.map((f) => ({ ...f, avgRating: f.avgRating ? Number(f.avgRating.toFixed(2)) : null })),
    openEscalations: escalatedOpen,
  });
});

router.get('/escalations', async (req, res) => {
  const list = await Appointment.find({ escalated: true })
    .populate('student', 'name email')
    .populate('faculty', 'name email department')
    .populate('slot', 'date startTime endTime')
    .sort({ escalationResolved: 1, escalatedAt: -1 });
  res.json(list);
});

// "Check Now" button: run the same check the hourly job runs.
router.post('/check-now', async (req, res) => {
  const flagged = await runEscalationCheck();
  res.json({ flagged });
});

router.patch('/escalations/:id/resolve', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const appt = await Appointment.findOne({ _id: req.params.id, escalated: true });
  if (!appt) return res.status(404).json({ message: 'Escalation not found' });
  appt.escalationResolved = true;
  appt.adminNote = String(req.body.adminNote || '').trim().slice(0, 500);
  await appt.save();
  res.json(appt);
});

module.exports = router;
