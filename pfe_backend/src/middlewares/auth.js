const ApiError = require('../utils/ApiError');
const {
  getBearerToken,
  getConfiguredSecret,
  getCookieToken,
  hydrateClient,
  verifyToken,
} = require('./authShared');

const CLIENT_COOKIE_NAME = process.env.AUTH_COOKIE_NAME || 'access_token';

// Returns client secret.
function getClientSecret() {
  return getConfiguredSecret(['JWT_SECRET'], 'JWT_SECRET is not configured');
}

// Handles authenticate client.
const authenticateClient = async (req, res, next) => {
  try {
    const token = getCookieToken(req, CLIENT_COOKIE_NAME) || getBearerToken(req);
    if (!token) {
      throw ApiError.unauthorized('Missing token');
    }

    const payload = verifyToken(token, getClientSecret());
    if (payload?.role !== 'CLIENT' || !payload?.sub) {
      throw ApiError.unauthorized('Invalid token');
    }

    const client = await hydrateClient(payload.sub);
    req.auth = { role: payload.role, clientId: payload.sub };
    req.client = client;
    next();
  } catch (error) {
    next(error);
  }
};

// Handles authenticate client optional.
const authenticateClientOptional = async (req, res, next) => {
  try {
    const token = getCookieToken(req, CLIENT_COOKIE_NAME) || getBearerToken(req);
    if (!token) {
      return next();
    }

    let payload;
    try {
      payload = verifyToken(token, getClientSecret());
    } catch {
      return next();
    }

    if (payload?.role !== 'CLIENT' || !payload?.sub) {
      return next();
    }

    const client = await hydrateClient(payload.sub).catch(() => null);
    if (!client) {
      return next();
    }

    req.auth = { role: payload.role, clientId: payload.sub };
    req.client = client;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = { authenticateClient, authenticateClientOptional };
