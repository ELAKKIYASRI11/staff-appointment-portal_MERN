const cron = require('node-cron');
const Appointment = require('../models/Appointment');

const HOURS = Number(process.env.ESCALATION_HOURS) || 48;

// Flags every Pending appointment older than HOURS that is not yet flagged.
async function runEscalationCheck() {
  const cutoff = new Date(Date.now() - HOURS * 60 * 60 * 1000);
  const result = await Appointment.updateMany(
    { status: 'Pending', escalated: false, createdAt: { $lt: cutoff } },
    { $set: { escalated: true, escalatedAt: new Date() } }
  );
  const flagged = result.modifiedCount || 0;
  console.log(`[escalation] checked at ${new Date().toISOString()} - flagged ${flagged}`);
  return flagged;
}

// Runs at minute 0 of every hour (the MERN equivalent of Spring's @Scheduled).
function startEscalationJob() {
  cron.schedule('0 * * * *', () => runEscalationCheck().catch(console.error));
  console.log(`Escalation job scheduled (hourly, threshold ${HOURS}h)`);
}

module.exports = { runEscalationCheck, startEscalationJob };
