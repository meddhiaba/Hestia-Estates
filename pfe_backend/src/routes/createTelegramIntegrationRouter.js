const express = require('express');

const requireIntegrationKey = require('../middlewares/requireIntegrationKey');
const { requireRecaptcha } = require('../middlewares/recaptcha');

// Creates telegram integration router.
function createTelegramIntegrationRouter(controller) {
  const router = express.Router();

  router.post('/telegram/start-link', requireRecaptcha(), controller.createTelegramStartLink);
  router.post('/telegram/webhook', controller.telegramWebhook);
  router.patch('/appointments/:appointmentId/google-event', controller.attachGoogleEventId);

  router.use('/n8n', requireIntegrationKey);
  router.patch('/n8n/appointments/:appointmentId/google-event', controller.attachGoogleEventId);
  router.get('/n8n/reminders/due-24h', controller.getDue24hReminders);
  router.get('/n8n/reminders/due-12h', controller.getDue12hReminders);
  router.patch('/n8n/appointments/:appointmentId/reminder-24h-sent', controller.markReminder24hSent);
  router.patch('/n8n/appointments/:appointmentId/reminder-12h-sent', controller.markReminder12hSent);

  return router;
}

module.exports = createTelegramIntegrationRouter;
