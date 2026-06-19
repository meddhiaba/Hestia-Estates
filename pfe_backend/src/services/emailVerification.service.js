const crypto = require("crypto");

const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const emailSenderService = require("./emailSender.service");

const PURPOSE_SIGNUP = "SIGNUP";
const PURPOSE_LOGIN = "LOGIN";
const PURPOSE_PASSWORD_RESET = "PASSWORD_RESET";

// Normalizes email.
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// Handles mask email.
function maskEmail(email) {
  const normalized = normalizeEmail(email);
  const at = normalized.indexOf("@");
  if (at <= 1) return normalized;
  const name = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  const visible = Math.min(2, name.length);
  return `${name.slice(0, visible)}${"*".repeat(Math.max(name.length - visible, 1))}@${domain}`;
}

// Returns code hash secret.
function getCodeHashSecret() {
  return process.env.EMAIL_OTP_HASH_SECRET || process.env.JWT_SECRET || "change-me-otp-secret";
}

// Handles hash code.
function hashCode({ purpose, email, code }) {
  return crypto
    .createHash("sha256")
    .update(`${getCodeHashSecret()}:${purpose}:${normalizeEmail(email)}:${String(code || "").trim()}`)
    .digest("hex");
}

// Returns ttl minutes.
function getTtlMinutes() {
  const raw = Number(process.env.EMAIL_OTP_TTL_MINUTES || 10);
  if (!Number.isFinite(raw)) return 10;
  return Math.min(Math.max(Math.trunc(raw), 3), 30);
}

// Returns resend cooldown seconds.
function getResendCooldownSeconds() {
  const raw = Number(process.env.EMAIL_OTP_RESEND_COOLDOWN_SECONDS || 45);
  if (!Number.isFinite(raw)) return 45;
  return Math.min(Math.max(Math.trunc(raw), 10), 300);
}

// Returns max attempts.
function getMaxAttempts() {
  const raw = Number(process.env.EMAIL_OTP_MAX_ATTEMPTS || 5);
  if (!Number.isFinite(raw)) return 5;
  return Math.min(Math.max(Math.trunc(raw), 1), 10);
}

// Generates numeric code.
function generateNumericCode() {
  const n = crypto.randomInt(0, 1_000_000);
  return String(n).padStart(6, "0");
}

// Returns success message.
function getSuccessMessage(purpose) {
  if (purpose === PURPOSE_SIGNUP) return "Verification code sent. Check your email to complete signup.";
  if (purpose === PURPOSE_LOGIN) return "Verification code sent. Check your email to complete login.";
  return "Verification code sent. Check your email to continue.";
}

// Parses boolean.
function parseBoolean(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "n", "off"].includes(normalized)) return false;
  return null;
}

// Handles is debug mode.
function isDebugMode() {
  const explicit = parseBoolean(process.env.EMAIL_OTP_DEBUG);
  if (explicit !== null) return explicit;
  return process.env.NODE_ENV !== "production";
}

// Handles invalid code error.
function invalidCodeError() {
  return ApiError.badRequest("Verification code is invalid or expired.");
}

class EmailVerificationService {
  getPurposes() {
    return {
      SIGNUP: PURPOSE_SIGNUP,
      LOGIN: PURPOSE_LOGIN,
      PASSWORD_RESET: PURPOSE_PASSWORD_RESET,
    };
  }

  async issueCode({ purpose, email, metadata = null, ip = null, userAgent = null }) {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) throw ApiError.badRequest("Email is required.");

    const now = new Date();
    const ttlMinutes = getTtlMinutes();
    const cooldownSeconds = getResendCooldownSeconds();
    const cooldownStart = new Date(now.getTime() - cooldownSeconds * 1000);

    const recent = await prisma.emailVerificationCode.findFirst({
      where: {
        purpose,
        email: normalizedEmail,
        created_at: { gte: cooldownStart },
        used_at: null,
      },
      orderBy: { created_at: "desc" },
      select: { id: true, created_at: true, expires_at: true },
    });

    if (recent) {
      const waitMs = recent.created_at.getTime() + cooldownSeconds * 1000 - now.getTime();
      const waitSeconds = Math.max(Math.ceil(waitMs / 1000), 1);
      throw ApiError.badRequest(`Please wait ${waitSeconds}s before requesting another verification code.`);
    }

    await prisma.emailVerificationCode.updateMany({
      where: {
        purpose,
        email: normalizedEmail,
        used_at: null,
      },
      data: { used_at: now },
    });

    const code = generateNumericCode();
    console.log("this is the verification code:",code);
    const codeHash = hashCode({ purpose, email: normalizedEmail, code });
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);

    await prisma.emailVerificationCode.create({
      data: {
        purpose,
        email: normalizedEmail,
        code_hash: codeHash,
        expires_at: expiresAt,
        requested_ip: ip || null,
        user_agent: userAgent ? String(userAgent).slice(0, 512) : null,
        metadata: metadata || undefined,
      },
    });

    await emailSenderService.sendVerificationCode({
      to: normalizedEmail,
      code,
      purpose,
      ttlMinutes,
    });

    return {
      success: true,
      message: getSuccessMessage(purpose),
      data: {
        verification_required: true,
        purpose,
        email: maskEmail(normalizedEmail),
        expires_at: expiresAt.toISOString(),
        resend_after_seconds: cooldownSeconds,
        ...(isDebugMode() ? { verification_code_debug: code } : {}),
      },
    };
  }

  async verifyCode({ purpose, email, code, consume = true }) {
    const normalizedEmail = normalizeEmail(email);
    const rawCode = String(code || "").trim();

    if (!normalizedEmail || !rawCode) {
      throw invalidCodeError();
    }

    const now = new Date();
    const record = await prisma.emailVerificationCode.findFirst({
      where: {
        purpose,
        email: normalizedEmail,
        used_at: null,
      },
      orderBy: { created_at: "desc" },
      select: {
        id: true,
        code_hash: true,
        expires_at: true,
        attempts: true,
        metadata: true,
      },
    });

    if (!record) throw invalidCodeError();
    if (record.expires_at.getTime() <= Date.now()) {
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: { used_at: now },
      });
      throw invalidCodeError();
    }

    const maxAttempts = getMaxAttempts();
    if (record.attempts >= maxAttempts) {
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: { used_at: now },
      });
      throw invalidCodeError();
    }

    console.log(rawCode);
    const expectedHash = hashCode({ purpose, email: normalizedEmail, code: rawCode });
    if (expectedHash !== record.code_hash) {
      const nextAttempts = record.attempts + 1;
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: {
          attempts: nextAttempts,
          ...(nextAttempts >= maxAttempts ? { used_at: now } : {}),
        },
      });
      throw invalidCodeError();
    }

    if (consume) {
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: { used_at: now },
      });
    }

    return {
      ok: true,
      metadata: record.metadata || null,
      email: normalizedEmail,
    };
  }

  async invalidateActiveCodes({ purpose, email }) {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return;
    await prisma.emailVerificationCode.updateMany({
      where: {
        purpose,
        email: normalizedEmail,
        used_at: null,
      },
      data: { used_at: new Date() },
    });
  }
}

module.exports = new EmailVerificationService();
