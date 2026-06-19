const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");

const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const emailVerificationService = require("./emailVerification.service");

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
const RESEND_FLOWS = {
  REGISTER: "REGISTER",
  LOGIN: "LOGIN",
  GOOGLE: "GOOGLE",
};
const googleOAuthClient = new OAuth2Client();

// Returns jwt secret.
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw ApiError.internal("JWT_SECRET is not configured");
  }
  return secret;
}

// Returns jwt expires in.
function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || "7d";
}

// Returns whether client login should require an email OTP after password auth.
function isClientLoginOtpRequired() {
  const raw = String(process.env.CLIENT_LOGIN_OTP_REQUIRED || "").trim().toLowerCase();
  if (!raw) return true;
  return raw === "true" || raw === "1" || raw === "yes";
}

// Handles sign client token.
function signClientToken(client) {
  const secret = getJwtSecret();
  return jwt.sign({ role: "CLIENT" }, secret, {
    subject: client.id,
    expiresIn: getJwtExpiresIn(),
  });
}

// Normalizes email.
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// Normalizes telegram id.
function normalizeTelegramId(telegramId) {
  const value = String(telegramId || "").trim();
  return value || null;
}

// Handles as trimmed.
function asTrimmed(value) {
  return String(value || "").trim();
}

// Parses google client ids.
function parseGoogleClientIds() {
  const raw = [
    process.env.GOOGLE_CLIENT_IDS,
    process.env.GOOGLE_CLIENT_ID,
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  ]
    .filter(Boolean)
    .join(",");

  return Array.from(
    new Set(
      String(raw || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

// Normalizes phone.
function normalizePhone(value) {
  const phone = String(value || "").trim();
  return phone || null;
}

// Parses name from payload.
function parseNameFromPayload(payload, normalizedEmail) {
  const localPart = normalizedEmail.split("@")[0] || "Client";
  const fallbackFirst = asTrimmed(localPart.split(/[.\-_]/)[0] || "Client");
  const fullName = asTrimmed(payload?.name || "");
  const parts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];

  const first_name = asTrimmed(payload?.given_name || parts[0] || fallbackFirst || "Client");
  const last_name = asTrimmed(payload?.family_name || parts.slice(1).join(" "));

  return {
    first_name: first_name || "Client",
    last_name: last_name || "Google",
  };
}

// Handles verify google identity token.
async function verifyGoogleIdentityToken(idToken) {
  const token = String(idToken || "").trim();
  if (!token) {
    throw ApiError.badRequest("Google ID token is required.");
  }

  const audiences = parseGoogleClientIds();
  if (!audiences.length) {
    throw ApiError.badRequest("Google sign-in is not configured on backend.");
  }

  let payload = null;
  try {
    const ticket = await googleOAuthClient.verifyIdToken({
      idToken: token,
      audience: audiences,
    });
    payload = ticket.getPayload() || null;
  } catch (error) {
    throw ApiError.unauthorized("Invalid Google token.");
  }

  const normalizedEmail = normalizeEmail(payload?.email);
  if (!normalizedEmail || payload?.email_verified !== true) {
    throw ApiError.unauthorized("Google account email is missing or not verified.");
  }

  return {
    sub: String(payload?.sub || ""),
    email: normalizedEmail,
    phone: normalizePhone(payload?.phone_number),
    ...parseNameFromPayload(payload, normalizedEmail),
  };
}

/**
 * Auth Service (Clients)
 * Handles registration/login and JWT issuance.
 * New behavior:
 * - register/login are now two-step flows:
 *   1) without `verification_code` => send OTP code by email
 *   2) with `verification_code` => verify and complete action
 */
class AuthService {
  async registerClient({
    first_name,
    last_name,
    email,
    phone,
    password,
    verification_code,
    ip,
    userAgent,
  }) {
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      throw ApiError.badRequest("Email is required.");
    }

    if (!phone || !String(phone).trim()) {
      throw ApiError.badRequest("Phone is required.");
    }

    const existingByEmail = await prisma.client.findUnique({ where: { email: normalizedEmail } });
    if (existingByEmail) {
      throw ApiError.conflict("A client with this email already exists.");
    }

    if (!verification_code) {
      const passwordHash = await bcrypt.hash(String(password || ""), 12);

      return emailVerificationService.issueCode({
        purpose: emailVerificationService.getPurposes().SIGNUP,
        email: normalizedEmail,
        metadata: {
          first_name: asTrimmed(first_name),
          last_name: asTrimmed(last_name),
          email: normalizedEmail,
          phone: asTrimmed(phone),
          password_hash: passwordHash,
        },
        ip,
        userAgent,
      });
    }

    const verify = await emailVerificationService.verifyCode({
      purpose: emailVerificationService.getPurposes().SIGNUP,
      email: normalizedEmail,
      code: verification_code,
    });

    const pending = verify.metadata || {};
    const safeFirstName = asTrimmed(pending.first_name || first_name);
    const safeLastName = asTrimmed(pending.last_name || last_name);
    const safePhone = asTrimmed(pending.phone || phone);
    const safePasswordHash = String(pending.password_hash || "").trim();

    if (!safeFirstName || !safeLastName || !safePhone || !safePasswordHash) {
      throw ApiError.badRequest("Signup verification payload expired. Please request a new code.");
    }

    const client = await prisma.client.create({
      data: {
        first_name: safeFirstName,
        last_name: safeLastName,
        email: normalizedEmail,
        phone: safePhone,
        password_hash: safePasswordHash,
      },
      select: CLIENT_SAFE_SELECT,
    });

    const access_token = signClientToken(client);

    return {
      success: true,
      verification_completed: true,
      client,
      access_token,
      token_type: "Bearer",
      expires_in: getJwtExpiresIn(),
    };
  }

  async loginClient({ email, telegram_id, password, verification_code, ip, userAgent }) {
    if (!email && !telegram_id) {
      throw ApiError.badRequest("Please provide 'email' or 'telegram_id'.");
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedTelegramId = normalizeTelegramId(telegram_id);

    const client = normalizedEmail
      ? await prisma.client.findUnique({ where: { email: normalizedEmail } })
      : await prisma.client.findUnique({ where: { telegram_id: normalizedTelegramId } });

    if (!client) {
      throw ApiError.unauthorized("Invalid credentials.");
    }

    if (!client.password_hash) {
      throw ApiError.unauthorized("This account has no password configured.");
    }

    const ok = await bcrypt.compare(password, client.password_hash);
    if (!ok) {
      throw ApiError.unauthorized("Invalid credentials.");
    }

    if (!isClientLoginOtpRequired()) {
      const safeClient = await prisma.client.findUnique({
        where: { id: client.id },
        select: CLIENT_SAFE_SELECT,
      });

      const access_token = signClientToken(safeClient);

      return {
        success: true,
        verification_completed: true,
        client: safeClient,
        access_token,
        token_type: "Bearer",
        expires_in: getJwtExpiresIn(),
      };
    }

    const clientEmail = normalizeEmail(client.email);
    if (!clientEmail) {
      throw ApiError.badRequest("This account has no email configured for verification.");
    }

    if (!verification_code) {
      return emailVerificationService.issueCode({
        purpose: emailVerificationService.getPurposes().LOGIN,
        email: clientEmail,
        metadata: { client_id: client.id },
        ip,
        userAgent,
      });
    }

    const verify = await emailVerificationService.verifyCode({
      purpose: emailVerificationService.getPurposes().LOGIN,
      email: clientEmail,
      code: verification_code,
    });

    const expectedClientId = String(verify?.metadata?.client_id || "");
    if (expectedClientId && expectedClientId !== client.id) {
      throw ApiError.badRequest("Verification code does not match this account.");
    }

    const safeClient = await prisma.client.findUnique({
      where: { id: client.id },
      select: CLIENT_SAFE_SELECT,
    });

    const access_token = signClientToken(safeClient);

    return {
      success: true,
      verification_completed: true,
      client: safeClient,
      access_token,
      token_type: "Bearer",
      expires_in: getJwtExpiresIn(),
    };
  }

  async loginClientWithGoogle({
    id_token,
    phone,
  }) {
    const profile = await verifyGoogleIdentityToken(id_token);
    const normalizedEmail = profile.email;
    const providedPhone = normalizePhone(phone);
    const desiredPhone = providedPhone || normalizePhone(profile.phone);

    const existingClient = await prisma.client.findUnique({ where: { email: normalizedEmail } });
    let clientId = existingClient?.id || null;

    if (existingClient) {
      const patch = {};
      if (!normalizePhone(existingClient.phone) && desiredPhone) {
        patch.phone = desiredPhone;
      }
      if (!asTrimmed(existingClient.first_name) && profile.first_name) {
        patch.first_name = profile.first_name;
      }
      if (!asTrimmed(existingClient.last_name) && profile.last_name) {
        patch.last_name = profile.last_name;
      }

      if (Object.keys(patch).length) {
        await prisma.client.update({
          where: { id: existingClient.id },
          data: patch,
        });
      }
    } else {
      const created = await prisma.client.create({
        data: {
          first_name: profile.first_name,
          last_name: profile.last_name,
          email: normalizedEmail,
          phone: desiredPhone,
          password_hash: null,
        },
        select: { id: true },
      });
      clientId = created.id;
    }

    const safeClient = await prisma.client.findUnique({
      where: { id: clientId },
      select: CLIENT_SAFE_SELECT,
    });

    const access_token = signClientToken(safeClient);
    return {
      success: true,
      verification_completed: true,
      auth_provider: "google",
      client: safeClient,
      access_token,
      token_type: "Bearer",
      expires_in: getJwtExpiresIn(),
    };
  }

  getResendFlows() {
    return RESEND_FLOWS;
  }

  async resendVerificationCode(payload = {}) {
    const flow = String(payload.flow || "").trim().toUpperCase();

    if (flow === RESEND_FLOWS.REGISTER) {
      return this.registerClient({
        ...payload,
        verification_code: undefined,
      });
    }

    if (flow === RESEND_FLOWS.LOGIN) {
      return this.loginClient({
        ...payload,
        verification_code: undefined,
      });
    }

    if (flow === RESEND_FLOWS.GOOGLE) {
      return {
        success: true,
        message: "Google sign-in does not require email verification anymore. Please click Continue with Google again.",
        data: {
          verification_required: false,
          auth_provider: "google",
        },
      };
    }

    throw ApiError.badRequest("Unsupported resend flow.");
  }
}

module.exports = new AuthService();
