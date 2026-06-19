const createTelegramIntegrationRouter = require('./createTelegramIntegrationRouter');
const integrationV5Controller = require('../controllers/integration_v5.controller');

module.exports = createTelegramIntegrationRouter(integrationV5Controller);
