const ApiError = require('../utils/ApiError');
const {
  getBearerToken,
  getConfiguredSecret,
  getCookieToken,
  hydrateStaff,
  verifyToken,
} = require('./authShared');

const STAFF_COOKIE_NAME = process.env.STAFF_COOKIE_NAME || 'staff_token';

// Returns staff secret.
function getStaffSecret() {
  return getConfiguredSecret(
    ['STAFF_JWT_SECRET', 'JWT_SECRET'],
    'STAFF_JWT_SECRET (or JWT_SECRET) is not configured',
  );
}

// Handles authenticate staff.
const authenticateStaff = async (req, res, next) => {
  try {
    const token = getCookieToken(req, STAFF_COOKIE_NAME) || getBearerToken(req);
    if (!token) {
      throw ApiError.unauthorized('Missing token');
    }

    const payload = verifyToken(token, getStaffSecret());
    const role = payload?.role;
    const sub = payload?.sub;

    if (!sub || (role !== 'ADMIN' && role !== 'AGENT')) {
      throw ApiError.unauthorized('Invalid token');
    }

    req.staff = await hydrateStaff(role, sub);
    next();
  } catch (error) {
    next(error);
  }
};

// Handles authenticate staff optional.
const authenticateStaffOptional = async (req, res, next) => {
  try {
    const token = getCookieToken(req, STAFF_COOKIE_NAME) || getBearerToken(req);
    if (!token) {
      return next();
    }

    let payload;
    try {
      payload = verifyToken(token, getStaffSecret());
    } catch {
      return next();
    }

    const role = payload?.role;
    const sub = payload?.sub;
    if (!sub || (role !== 'ADMIN' && role !== 'AGENT')) {
      return next();
    }

    try {
      req.staff = await hydrateStaff(role, sub);
    } catch {
      // Ignore invalid staff sessions on public routes.
    }

    next();
  } catch (error) {
    next(error);
  }
};

// Handles require staff role.
const requireStaffRole = (...allowed) => (req, res, next) => {
  const role = req.staff?.role;
  if (!role) {
    return next(ApiError.unauthorized('Missing token'));
  }
  if (!allowed.includes(role)) {
    return next(ApiError.forbidden('Forbidden'));
  }
  return next();
};

module.exports = { authenticateStaff, authenticateStaffOptional, requireStaffRole };
