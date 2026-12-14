const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Availability', required: true },
    purpose: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected', 'Completed'],
      default: 'Pending',
      index: true,
    },
    remarks: { type: String, trim: true },        // faculty remarks after the meeting
    rating: { type: Number, min: 1, max: 5 },     // student rating after completion

    // 48-hour escalation fields
    escalated: { type: Boolean, default: false, index: true },
    escalatedAt: { type: Date },
    escalationResolved: { type: Boolean, default: false },
    adminNote: { type: String, trim: true },
  },
  { timestamps: true } // createdAt is what the escalation job compares against
);

module.exports = mongoose.model('Appointment', appointmentSchema);
