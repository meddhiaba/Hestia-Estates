const ApiError = require('../utils/ApiError');

// Handles is uuid.
function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));
}

// Parses reference time.
function parseReferenceTime(rawValue) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return new Date();
  }

  const candidate = new Date(String(rawValue));
  if (Number.isNaN(candidate.getTime())) {
    throw ApiError.badRequest('Invalid referenceTime. Use ISO date format, for example 2026-04-30T10:00:00.000Z');
  }

  return candidate;
}

// Creates telegram integration controller.
function createTelegramIntegrationController(telegramBookingService) {
  // Handles telegram webhook.
  async function telegramWebhook(req, res, next) {
    try {
      const result = await telegramBookingService.handleTelegramUpdate(req.body);
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      const message = String(error?.message || '');
      if (message.includes('Telegram sendMessage failed')) {
        // Soft-fail Telegram delivery errors so n8n/webhook flows do not crash.
        return res.status(200).json({
          success: false,
          warning: 'telegram_delivery_failed',
          message,
        });
      }
      return next(error);
    }
  }

  // Creates telegram start link.
  async function createTelegramStartLink(req, res, next) {
    try {
      const result = await telegramBookingService.createTelegramStartLink(req.body);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Handles attach google event id.
  async function attachGoogleEventId(req, res, next) {
    try {
      const appointmentId = req.params.appointmentId;
      if (!isUuid(appointmentId)) {
        throw ApiError.badRequest('Invalid appointment id');
      }

      const result = await telegramBookingService.attachGoogleEventId(appointmentId, req.body);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Returns due24h reminders.
  async function getDue24hReminders(req, res, next) {
    try {
      const referenceTime = parseReferenceTime(req.query.referenceTime);
      const reminders = await telegramBookingService.getDue24hReminderCandidates(referenceTime);
      return res.status(200).json({
        success: true,
        data: reminders,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Returns due12h reminders.
  async function getDue12hReminders(req, res, next) {
    try {
      const referenceTime = parseReferenceTime(req.query.referenceTime);
      const reminders = await telegramBookingService.getDue12hReminderCandidates(referenceTime);
      return res.status(200).json({
        success: true,
        data: reminders,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Marks reminder24h sent.
  async function markReminder24hSent(req, res, next) {
    try {
      const appointmentId = req.params.appointmentId;
      if (!isUuid(appointmentId)) {
        throw ApiError.badRequest('Invalid appointment id');
      }

      const result = await telegramBookingService.markReminder24hSent(appointmentId);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Marks reminder12h sent.
  async function markReminder12hSent(req, res, next) {
    try {
      const appointmentId = req.params.appointmentId;
      if (!isUuid(appointmentId)) {
        throw ApiError.badRequest('Invalid appointment id');
      }

      const result = await telegramBookingService.markReminder12hSent(appointmentId);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  return {
    telegramWebhook,
    createTelegramStartLink,
    attachGoogleEventId,
    getDue24hReminders,
    getDue12hReminders,
    markReminder24hSent,
    markReminder12hSent,
  };
}

module.exports = createTelegramIntegrationController;
