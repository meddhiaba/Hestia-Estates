const ApiError = require("../utils/ApiError");
const {
  getBearerToken,
  getConfiguredSecret,
  getCookieToken,
  hydrateClient,
  hydrateStaff,
  verifyTokenWithSecrets,
} = require("./authShared");

const CLIENT_COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "access_token";
const STAFF_COOKIE_NAME = process.env.STAFF_COOKIE_NAME || "staff_token";

// Returns candidate secrets.
function getCandidateSecrets() {
  return [
    getConfiguredSecret(["JWT_SECRET"], "JWT_SECRET is not configured"),
    getConfiguredSecret(
      ["STAFF_JWT_SECRET", "JWT_SECRET"],
      "STAFF_JWT_SECRET (or JWT_SECRET) is not configured",
    ),
  ];
}

// Handles authenticate any user.
const authenticateAnyUser = async (req, res, next) => {
  try {
    const bearerToken = getBearerToken(req);
    const clientCookieToken = getCookieToken(req, CLIENT_COOKIE_NAME);
    const staffCookieToken = getCookieToken(req, STAFF_COOKIE_NAME);

    if (clientCookieToken && staffCookieToken) {
      return next(ApiError.unauthorized("Ambiguous session: both client and staff cookies are present"));
    }

    const token = bearerToken || clientCookieToken || staffCookieToken;
    if (!token) {
      throw ApiError.unauthorized("Missing token");
    }

    const payload = verifyTokenWithSecrets(token, getCandidateSecrets());
    const role = payload?.role;
    const sub = payload?.sub;

    if (!sub || !["CLIENT", "ADMIN", "AGENT"].includes(role)) {
      throw ApiError.unauthorized("Invalid token");
    }

    if (role === "CLIENT") {
      const client = await hydrateClient(sub);
      req.client = client;
      req.actor = {
        role: "CLIENT",
        kind: "CLIENT",
        clientId: client.id,
        staffId: null,
        client,
        staff: null,
      };
      return next();
    }

    const staff = await hydrateStaff(role, sub);
    req.staff = staff;
    req.actor = {
      role,
      kind: "STAFF",
      clientId: null,
      staffId: role === "ADMIN" ? staff.admin.id : staff.agent.id,
      client: null,
      staff,
    };

    return next();
  } catch (error) {
    next(error);
  }
};

// Handles require any role.
const requireAnyRole = (...allowed) => (req, res, next) => {
  const role = req.actor?.role;

  if (!role) {
    return next(ApiError.unauthorized("Missing token"));
  }

  if (!allowed.includes(role)) {
    return next(ApiError.forbidden("Forbidden"));
  }

  return next();
};

module.exports = {
  authenticateAnyUser,
  requireAnyRole,
};
