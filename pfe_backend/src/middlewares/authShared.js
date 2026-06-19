const jwt = require('jsonwebtoken');

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

const CLIENT_SAFE_SELECT = {
  id: true,
  telegram_id: true,
  first_name: true,
  last_name: true,
  phone: true,
  email: true,
  profile_photo_url: true,
  created_at: true,
};

const ADMIN_SAFE_SELECT = {
  id: true,
  email: true,
  is_super_admin: true,
  status: true,
  created_at: true,
  last_login: true,
};

const AGENT_SAFE_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  email: true,
  phone: true,
  profile_photo_url: true,
  timezone: true,
  status: true,
  google_calendar_id: true,
  last_login: true,
};

// Returns bearer token.
function getBearerToken(req) {
  const auth = req.headers.authorization;
  if (!auth) return null;

  const [type, token] = auth.split(' ');
  if (type !== 'Bearer' || !token) return null;

  return token;
}

// Returns cookie token.
function getCookieToken(req, cookieName) {
  return req.cookies?.[cookieName] || null;
}

// Returns configured secret.
function getConfiguredSecret(candidates, errorMessage) {
  for (const key of candidates) {
    const value = process.env[key];
    if (value) {
      return value;
    }
  }

  throw ApiError.internal(errorMessage);
}

// Handles verify token.
function verifyToken(token, secret) {
  try {
    return jwt.verify(token, secret);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }
}

// Handles verify token with secrets.
function verifyTokenWithSecrets(token, secrets) {
  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret);
    } catch {
      continue;
    }
  }

  throw ApiError.unauthorized('Invalid or expired token');
}

// Handles hydrate client.
async function hydrateClient(sub) {
  const client = await prisma.client.findUnique({
    where: { id: sub },
    select: CLIENT_SAFE_SELECT,
  });

  if (!client) {
    throw ApiError.unauthorized('Client not found');
  }

  return client;
}

// Handles hydrate staff.
async function hydrateStaff(role, sub) {
  if (role === 'ADMIN') {
    const admin = await prisma.admin.findUnique({
      where: { id: sub },
      select: ADMIN_SAFE_SELECT,
    });

    if (!admin) {
      throw ApiError.unauthorized('Admin not found');
    }

    return { role, admin, agent: null };
  }

  if (role === 'AGENT') {
    const agent = await prisma.agent.findUnique({
      where: { id: sub },
      select: AGENT_SAFE_SELECT,
    });

    if (!agent) {
      throw ApiError.unauthorized('Agent not found');
    }

    if (agent.status !== 'ACTIVE') {
      throw ApiError.unauthorized('Account is suspended');
    }

    return { role, admin: null, agent };
  }

  throw ApiError.unauthorized('Invalid token');
}

module.exports = {
  getBearerToken,
  getCookieToken,
  getConfiguredSecret,
  verifyToken,
  verifyTokenWithSecrets,
  hydrateClient,
  hydrateStaff,
};
