const ApiError = require('../utils/ApiError');
const integrationService = require('../services/integration.service');

// Handles is uuid.
function isUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));
}

class IntegrationController {
    async processTelegramMessage(req, res, next) {
        try {
            const result = await integrationService.processTelegramMessage(req.body || {});
            res.json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    async attachGoogleEventId(req, res, next) {
        try {
            const appointmentId = req.params.id;
            if (!isUuid(appointmentId)) {
                throw ApiError.badRequest('Invalid appointment id');
            }

            const googleEventId = req.body?.google_event_id || req.body?.googleEventId;
            if (!googleEventId) {
                throw ApiError.badRequest('Missing required field: google_event_id');
            }

            const updated = await integrationService.attachGoogleEventId(appointmentId, String(googleEventId));
            res.json({
                success: true,
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new IntegrationController();
