const ApiError = require('../utils/ApiError');

// Handles require integration key.
function requireIntegrationKey(req, res, next) {
  const expected = process.env.N8N_INTEGRATION_KEY;
  if (!expected) {
    return next();
  }

  const provided = req.headers['x-integration-key'] || req.headers['x-integration-token'];
  if (provided !== expected) {
    return next(ApiError.unauthorized('Invalid integration key'));
  }

  return next();
}

module.exports = requireIntegrationKey;
