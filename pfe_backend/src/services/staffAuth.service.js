const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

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

// Returns jwt secret.
function getJwtSecret() {
    const secret = process.env.STAFF_JWT_SECRET || process.env.JWT_SECRET;
    if (!secret) {
        throw ApiError.internal('STAFF_JWT_SECRET (or JWT_SECRET) is not configured');
    }
    return secret;
}

// Returns jwt expires in.
function getJwtExpiresIn() {
    return process.env.STAFF_JWT_EXPIRES_IN || '12h';
}

// Handles sign staff token.
function signStaffToken({ role, sub }) {
    const secret = getJwtSecret();
    return jwt.sign(
        { role, kind: role },
        secret,
        {
            subject: sub,
            expiresIn: getJwtExpiresIn(),
        }
    );
}

class StaffAuthService {
    async loginAdmin({ email, password }) {
        const admin = await prisma.admin.findUnique({ where: { email } });
        if (!admin) throw ApiError.unauthorized('Invalid credentials');
        //if (admin.status !== 'ACTIVE') throw ApiError.unauthorized('Account is suspended');

        const ok = await bcrypt.compare(password, admin.password_hash);
        if (!ok) throw ApiError.unauthorized('Invalid credentials');

        await prisma.admin.update({ where: { id: admin.id }, data: { last_login: new Date() } });

        const safe = await prisma.admin.findUnique({ where: { id: admin.id }, select: ADMIN_SAFE_SELECT });
        const access_token = signStaffToken({ role: 'ADMIN', sub: admin.id });

        return { role: 'ADMIN', staff: safe, access_token, token_type: 'Cookie', expires_in: getJwtExpiresIn() };
    }

    async loginAgent({ email, password }) {
        const agent = await prisma.agent.findUnique({ where: { email } });
        if (!agent) throw ApiError.unauthorized('Invalid credentials');
        if (agent.status !== 'ACTIVE') throw ApiError.unauthorized('Account is suspended');
        if (!agent.password_hash) throw ApiError.unauthorized('This agent has no password set yet');

        const ok = await bcrypt.compare(password, agent.password_hash);
        if (!ok) throw ApiError.unauthorized('Invalid credentials');

        await prisma.agent.update({ where: { id: agent.id }, data: { last_login: new Date() } });

        const safe = await prisma.agent.findUnique({ where: { id: agent.id }, select: AGENT_SAFE_SELECT });
        const access_token = signStaffToken({ role: 'AGENT', sub: agent.id });

        return { role: 'AGENT', staff: safe, access_token, token_type: 'Cookie', expires_in: getJwtExpiresIn() };
    }

    async login({ email, password }) {
        if (!email || !password) { throw ApiError.badRequest('Missing required fields');}

        const normalizedEmail = String(email).trim().toLowerCase();

        const admin = await prisma.admin.findUnique({
            where: { email: normalizedEmail },
            select: { id: true },
        });

        if (admin) { return this.loginAdmin({ email: normalizedEmail, password });}

        const agent = await prisma.agent.findUnique({
            where: { email: normalizedEmail },
            select: { id: true },
        });

        if (agent) { return this.loginAgent({ email: normalizedEmail, password });}

        throw ApiError.unauthorized('Invalid credentials');
    }
}

module.exports = new StaffAuthService();

