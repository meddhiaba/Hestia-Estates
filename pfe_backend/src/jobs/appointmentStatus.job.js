const cron = require('node-cron');
const prisma = require('../config/prisma');

// Marks past appointments as completed.
async function markPastAppointmentsAsCompleted() {
  const now = new Date();

  const result = await prisma.appointment.updateMany({
    where: {
      status: {
        in: ['SCHEDULED', 'CONFIRMED'],
      },
      end_time: {
        lt: now,
      },
    },
    data: {
      status: 'COMPLETED',
      updated_at: now,
    },
  });

  if (result.count > 0) {
    console.log(`[appointment-status-job] Marked ${result.count} appointments as COMPLETED`);
  }

  return result;
}

// Handles start appointment status job.
function startAppointmentStatusJob() {
  cron.schedule('*/15 * * * *', async () => {
    try {
      await markPastAppointmentsAsCompleted();
    } catch (error) {
      console.error('[appointment-status-job] Failed:', error);
    }
  });

  console.log('[appointment-status-job] Started');
}

module.exports = {
  startAppointmentStatusJob,
  markPastAppointmentsAsCompleted,
};