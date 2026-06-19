const staffAuthService = require('../services/staffAuth.service');
const staffProfileService = require('../services/staffProfile.service');
const auditLogger = require('../services/auditLogger.service');

/**
 * Staff Auth Controller
 */
class StaffAuthController {
    constructor() {
        this.login = this.login.bind(this);
        this.me = this.me.bind(this);
        this.logout = this.logout.bind(this);
        this.profile = this.profile.bind(this);
        this.updateProfile = this.updateProfile.bind(this);
        this.changePassword = this.changePassword.bind(this);
    }

    getCookieName() {
        return process.env.STAFF_COOKIE_NAME || 'staff_token';
    }

    getClientCookieName() {
        return process.env.AUTH_COOKIE_NAME || 'access_token';
    }

    getCookieSameSite() {
        // Handles value.
        const value = (process.env.AUTH_COOKIE_SAMESITE || 'lax').toLowerCase();
        if (value === 'strict' || value === 'lax' || value === 'none') return value;
        return 'lax';
    }

    isCookieSecure() {
        if (process.env.AUTH_COOKIE_SECURE) return process.env.AUTH_COOKIE_SECURE === 'true';
        return process.env.NODE_ENV === 'production';
    }

    parseExpiresInMs(expiresIn) {
        if (!expiresIn || typeof expiresIn !== 'string') return null;

        const m = expiresIn.trim().match(/^(\d+)\s*([smhd])$/i);
        if (!m) return null;

        const n = Number(m[1]);
        const unit = m[2].toLowerCase();

        const multipliers = {
            s: 1000,
            m: 60_000,
            h: 3_600_000,
            d: 86_400_000,
        };

        return n * (multipliers[unit] || 0);
    }

    setAuthCookie(res, token, expiresIn) {
        const cookieName = this.getCookieName();
        const maxAge = this.parseExpiresInMs(expiresIn);

        res.cookie(cookieName, token, {
            httpOnly: true,
            secure: this.isCookieSecure(),
            sameSite: this.getCookieSameSite(),
            path: '/',
            ...(maxAge ? { maxAge } : {}),
        });
    }

    clearAuthCookie(res) {
        const cookieName = this.getCookieName();
        res.clearCookie(cookieName, { path: '/' });
    }

    clearClientCookie(res) {
        const cookieName = this.getClientCookieName();
        res.clearCookie(cookieName, { path: '/' });
    }

    /**
     * POST /api/staff/auth/login
     */
    async login(req, res, next) {
        try {
            const result = await staffAuthService.login(req.body);

            // Ensure role switching never keeps a stale client cookie around.
            this.clearClientCookie(res);
            this.setAuthCookie(res, result.access_token, result.expires_in);

            const { access_token, ...safe } = result;
            safe.token_type = 'Cookie';

            if (result?.role === 'ADMIN') {
                await auditLogger.log({
                    req,
                    action: 'ADMIN_LOGIN',
                    targetResource: 'ADMIN',
                    targetId: result.staff?.id,
                    summary: `Admin ${result.staff?.email || 'unknown'} logged in.`,
                    severity: 'INFO',
                    metadata: {
                        actor: {
                            role: 'ADMIN',
                            admin_id: result.staff?.id || null,
                            email: result.staff?.email || null,
                        },
                    },
                });
            } else if (result?.role === 'AGENT') {
                const firstName = result.staff?.first_name || '';
                const lastName = result.staff?.last_name || '';
                await auditLogger.log({
                    req,
                    action: 'AGENT_LOGIN',
                    targetResource: 'AGENT',
                    targetId: result.staff?.id,
                    summary: `Agent ${`${firstName} ${lastName}`.trim() || 'unknown'} logged in.`,
                    severity: 'INFO',
                    metadata: {
                        actor: {
                            role: 'AGENT',
                            agent_id: result.staff?.id || null,
                            email: result.staff?.email || null,
                            name: `${firstName} ${lastName}`.trim() || null,
                        },
                    },
                });
            }

            res.json({
                success: true,
                message: 'Login successful',
                data: safe,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/staff/auth/me
     */
    async me(req, res) {
        res.json({
            success: true,
            data: req.staff,
        });
    }

    /**
     * POST /api/staff/auth/logout
     */
    async logout(req, res, next) {
        try {
            this.clearAuthCookie(res);
            this.clearClientCookie(res);

            if (req.staff?.role === 'ADMIN') {
                await auditLogger.log({
                    req,
                    action: 'ADMIN_LOGOUT',
                    targetResource: 'ADMIN',
                    targetId: req.staff.admin?.id || null,
                    summary: `Admin ${req.staff.admin?.email || 'unknown'} logged out.`,
                    severity: 'INFO',
                });
            } else if (req.staff?.role === 'AGENT') {
                const firstName = req.staff.agent?.first_name || '';
                const lastName = req.staff.agent?.last_name || '';
                await auditLogger.log({
                    req,
                    action: 'AGENT_LOGOUT',
                    targetResource: 'AGENT',
                    targetId: req.staff.agent?.id || null,
                    summary: `Agent ${`${firstName} ${lastName}`.trim() || 'unknown'} logged out.`,
                    severity: 'INFO',
                });
            }

            res.json({
                success: true,
                message: 'Logged out successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/staff/auth/profile
     */
    async profile(req, res, next) {
        try {
            const agentId = req.staff?.agent?.id;
            const profile = await staffProfileService.getAgentProfile(agentId);
            res.json({
                success: true,
                data: profile,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/staff/auth/profile
     */
    async updateProfile(req, res, next) {
        try {
            const agentId = req.staff?.agent?.id;
            const profile = await staffProfileService.updateAgentProfile(agentId, req.body, req.file || null);
            res.json({
                success: true,
                message: 'Profile updated successfully',
                data: profile,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * POST /api/staff/auth/change-password
     */
    async changePassword(req, res, next) {
        try {
            const agentId = req.staff?.agent?.id;
            await staffProfileService.changeAgentPassword(agentId, req.body);
            res.json({
                success: true,
                message: 'Password changed successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new StaffAuthController();
