const mongoose = require('mongoose');

// One document = one bookable time slot created by a faculty member.
const availabilitySchema = new mongoose.Schema(
  {
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true },      // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true },   // HH:mm
    isBooked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Same faculty cannot create the same slot twice.
availabilitySchema.index({ faculty: 1, date: 1, startTime: 1 }, { unique: true });

module.exports = mongoose.model('Availability', availabilitySchema);
