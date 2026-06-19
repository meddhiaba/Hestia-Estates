const createTelegramIntegrationController = require('./createTelegramIntegrationController');
const telegramBookingService = require('../services/integration_v5.service');

module.exports = createTelegramIntegrationController(telegramBookingService);
