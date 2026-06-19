const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const emailVerificationService = require("./emailVerification.service");

const RESET_REQUEST_SUCCESS_MESSAGE = "Reset code sent successfully. Please check your email.";
const RESET_REQUEST_NOT_FOUND_MESSAGE = "No account found for this email.";
const INVALID_TOKEN_MESSAGE = "Invalid or expired reset token.";

// Normalizes email.
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// Handles hash reset token.
function hashResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Creates raw reset token.
function createRawResetToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Returns token ttl minutes.
function getTokenTtlMinutes() {
  const raw = Number(process.env.PASSWORD_RESET_TOKEN_TTL_MINUTES || 30);
  if (!Number.isFinite(raw)) return 30;
  return Math.min(Math.max(Math.trunc(raw), 5), 240);
}

// Handles is debug mode.
function isDebugMode() {
  return process.env.NODE_ENV !== "production" || process.env.PASSWORD_RESET_DEBUG === "true";
}

// Returns user id field.
function getUserIdField(role) {
  if (role === "CLIENT") return "client_id";
  if (role === "ADMIN") return "admin_id";
  if (role === "AGENT") return "agent_id";
  throw ApiError.badRequest("Invalid reset role.");
}

// Normalizes staff type.
function normalizeStaffType(type) {
  const normalized = String(type || "").trim().toUpperCase();
  if (normalized === "ADMIN" || normalized === "AGENT") return normalized;
  throw ApiError.badRequest("Invalid type. Use 'ADMIN' or 'AGENT'.");
}

// Returns client reset base url.
function getClientResetBaseUrl() {
  return (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
}

// Returns backoffice reset base url.
function getBackofficeResetBaseUrl() {
  return (process.env.BACKOFFICE_URL || "http://localhost:3001/backoffice").replace(/\/+$/, "");
}

// Builds reset url.
function buildResetUrl(role, token) {
  if (role === "CLIENT") {
    return `${getClientResetBaseUrl()}/auth/reset-password?token=${encodeURIComponent(token)}`;
  }
  return `${getBackofficeResetBaseUrl()}/reset-password?token=${encodeURIComponent(token)}&type=${encodeURIComponent(
    role
  )}`;
}

// Finds user by role and email.
async function findUserByRoleAndEmail(role, email) {
  if (role === "CLIENT") {
    return prisma.client.findUnique({
      where: { email },
      select: { id: true, email: true },
    });
  }

  if (role === "ADMIN") {
    return prisma.admin.findUnique({
      where: { email },
      select: { id: true, email: true, status: true },
    });
  }

  if (role === "AGENT") {
    return prisma.agent.findUnique({
      where: { email },
      select: { id: true, email: true, status: true },
    });
  }

  throw ApiError.badRequest("Invalid reset role.");
}

// Updates password by role.
async function updatePasswordByRole(tx, { role, userId, passwordHash }) {
  if (role === "CLIENT") {
    await tx.client.update({ where: { id: userId }, data: { password_hash: passwordHash } });
    return;
  }
  if (role === "ADMIN") {
    await tx.admin.update({ where: { id: userId }, data: { password_hash: passwordHash } });
    return;
  }
  if (role === "AGENT") {
    await tx.agent.update({ where: { id: userId }, data: { password_hash: passwordHash } });
    return;
  }
  throw ApiError.badRequest("Invalid reset role.");
}

// Ensures valid new password.
function ensureValidNewPassword(newPassword) {
  const password = String(newPassword || "");
  if (password.length < 8) {
    throw ApiError.badRequest("The new password must contain at least 8 characters.");
  }
  return password;
}

class PasswordResetService {
  async requestClientReset({ email, ip, userAgent }) {
    return this.requestReset({ role: "CLIENT", email, ip, userAgent });
  }

  async requestStaffReset({ type, email, ip, userAgent }) {
    const role = normalizeStaffType(type);
    return this.requestReset({ role, email, ip, userAgent });
  }

  async requestReset({ role, email, ip, userAgent }) {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) throw ApiError.badRequest("Email is required.");

    const user = await findUserByRoleAndEmail(role, normalizedEmail);
    if (!user) {
      return {
        success: false,
        message: RESET_REQUEST_NOT_FOUND_MESSAGE,
        data: {
          accountExists: false,
        },
      };
    }

    // Keep legacy reset-token flow for compatibility (email links still work).
    const ttlMinutes = getTokenTtlMinutes();
    const token = createRawResetToken();
    const tokenHash = hashResetToken(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);
    const userIdField = getUserIdField(role);

    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          role,
          used_at: null,
          [userIdField]: user.id,
        },
        data: { used_at: now },
      });

      await tx.passwordResetToken.create({
        data: {
          role,
          token_hash: tokenHash,
          expires_at: expiresAt,
          requested_ip: ip || null,
          user_agent: userAgent ? String(userAgent).slice(0, 512) : null,
          [userIdField]: user.id,
        },
      });
    });

    const resetUrl = buildResetUrl(role, token);
    console.info(`[password-reset] role=${role} email=${normalizedEmail} url=${resetUrl}`);

    const otpIssue = await emailVerificationService.issueCode({
      purpose: emailVerificationService.getPurposes().PASSWORD_RESET,
      email: normalizedEmail,
      metadata: {
        role,
        user_id: user.id,
      },
      ip,
      userAgent,
    });

    return {
      success: true,
      message: RESET_REQUEST_SUCCESS_MESSAGE,
      data: {
        accountExists: true,
        role,
        expires_at: otpIssue?.data?.expires_at,
        ...(isDebugMode() ? { reset_url: resetUrl } : {}),
        ...(otpIssue?.data?.verification_code_debug
          ? { verification_code_debug: otpIssue.data.verification_code_debug }
          : {}),
      },
    };
  }

  async confirmClientReset({ token, email, verification_code, new_password }) {
    return this.confirmReset({ role: "CLIENT", token, email, verification_code, newPassword: new_password });
  }

  async confirmStaffReset({ type, token, email, verification_code, new_password }) {
    const role = normalizeStaffType(type);
    return this.confirmReset({ role, token, email, verification_code, newPassword: new_password });
  }

  async confirmReset({ role, token, email, verification_code, newPassword }) {
    const password = ensureValidNewPassword(newPassword);

    const rawToken = String(token || "").trim();
    if (rawToken) {
      return this.confirmResetByToken({ role, token: rawToken, password });
    }

    const normalizedEmail = normalizeEmail(email);
    const rawCode = String(verification_code || "").trim();
    if (!normalizedEmail || !rawCode) {
      throw ApiError.badRequest("Provide either token, or email + verification_code.");
    }

    return this.confirmResetByCode({ role, email: normalizedEmail, verificationCode: rawCode, password });
  }

  async confirmResetByToken({ role, token, password }) {
    const tokenHash = hashResetToken(token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        role: true,
        expires_at: true,
        used_at: true,
        client_id: true,
        admin_id: true,
        agent_id: true,
      },
    });

    if (!record || record.role !== role) {
      throw ApiError.badRequest(INVALID_TOKEN_MESSAGE);
    }
    if (record.used_at) {
      throw ApiError.badRequest(INVALID_TOKEN_MESSAGE);
    }
    if (record.expires_at.getTime() <= Date.now()) {
      throw ApiError.badRequest(INVALID_TOKEN_MESSAGE);
    }

    const userIdField = getUserIdField(role);
    const userId = record[userIdField];
    if (!userId) throw ApiError.badRequest(INVALID_TOKEN_MESSAGE);

    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await updatePasswordByRole(tx, { role, userId, passwordHash });

      const marked = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          role,
          used_at: null,
          expires_at: { gt: now },
        },
        data: { used_at: now },
      });

      if (marked.count !== 1) {
        throw ApiError.badRequest(INVALID_TOKEN_MESSAGE);
      }

      await tx.passwordResetToken.updateMany({
        where: {
          role,
          used_at: null,
          [userIdField]: userId,
        },
        data: { used_at: now },
      });
    });

    return {
      success: true,
      message: "Password has been reset successfully.",
    };
  }

  async confirmResetByCode({ role, email, verificationCode, password }) {
    const verify = await emailVerificationService.verifyCode({
      purpose: emailVerificationService.getPurposes().PASSWORD_RESET,
      email,
      code: verificationCode,
    });

    const metadata = verify?.metadata || {};
    if (metadata?.role && String(metadata.role) !== role) {
      throw ApiError.badRequest("Verification code does not match this reset request.");
    }

    const user = await findUserByRoleAndEmail(role, email);
    if (!user) {
      throw ApiError.badRequest("Invalid or expired verification code.");
    }

    const expectedUserId = String(metadata?.user_id || "");
    if (expectedUserId && expectedUserId !== user.id) {
      throw ApiError.badRequest("Verification code does not match this account.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();
    const userIdField = getUserIdField(role);

    await prisma.$transaction(async (tx) => {
      await updatePasswordByRole(tx, { role, userId: user.id, passwordHash });

      await tx.passwordResetToken.updateMany({
        where: {
          role,
          used_at: null,
          [userIdField]: user.id,
        },
        data: { used_at: now },
      });
    });

    return {
      success: true,
      message: "Password has been reset successfully.",
    };
  }
}

module.exports = new PasswordResetService();
