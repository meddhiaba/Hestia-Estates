const authService = require('../services/auth.service');

/**
 * Auth Controller (Clients)
 */
class AuthController {
    constructor() {
        this.register = this.register.bind(this);
        this.login = this.login.bind(this);
        this.googleLogin = this.googleLogin.bind(this);
        this.resendCode = this.resendCode.bind(this);
        this.me = this.me.bind(this);
        this.logout = this.logout.bind(this);
    }

    getCookieName() {
        return process.env.AUTH_COOKIE_NAME || 'access_token';
    }

    getStaffCookieName() {
        return process.env.STAFF_COOKIE_NAME || 'staff_token';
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
        const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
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

    clearStaffCookie(res) {
        const cookieName = this.getStaffCookieName();
        res.clearCookie(cookieName, { path: '/' });
    }

    /**
     * POST /api/auth/register
     */
    async register(req, res, next) {
        try {
            const result = await authService.registerClient({
                ...req.body,
                ip: req.ip,
                userAgent: req.get('user-agent'),
            });

            if (!result?.access_token) {
                return res.status(200).json({
                    success: true,
                    ...(result?.message ? { message: result.message } : {}),
                    ...(result?.data ? { data: result.data } : {}),
                });
            }

            // Ensure role switching never keeps a stale staff cookie around.
            this.clearStaffCookie(res);
            this.setAuthCookie(res, result.access_token, result.expires_in);

            const { access_token, ...safe } = result;
            safe.token_type = 'Cookie';
            res.status(201).json({
                success: true,
                message: 'Registration successful',
                data: safe,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * POST /api/auth/login
     */
    async login(req, res, next) {
        try {
            const result = await authService.loginClient({
                ...req.body,
                ip: req.ip,
                userAgent: req.get('user-agent'),
            });

            if (!result?.access_token) {
                return res.status(200).json({
                    success: true,
                    ...(result?.message ? { message: result.message } : {}),
                    ...(result?.data ? { data: result.data } : {}),
                });
            }

            // Ensure role switching never keeps a stale staff cookie around.
            this.clearStaffCookie(res);
            this.setAuthCookie(res, result.access_token, result.expires_in);

            const { access_token, ...safe } = result;
            safe.token_type = 'Cookie';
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
     * POST /api/auth/google
     */
    async googleLogin(req, res, next) {
        try {
            const result = await authService.loginClientWithGoogle({
                ...req.body,
                ip: req.ip,
                userAgent: req.get('user-agent'),
            });

            if (!result?.access_token) {
                return res.status(200).json({
                    success: true,
                    ...(result?.message ? { message: result.message } : {}),
                    ...(result?.data ? { data: result.data } : {}),
                });
            }

            // Ensure role switching never keeps a stale staff cookie around.
            this.clearStaffCookie(res);
            this.setAuthCookie(res, result.access_token, result.expires_in);

            const { access_token, ...safe } = result;
            safe.token_type = 'Cookie';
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
     * POST /api/auth/resend-code
     */
    async resendCode(req, res, next) {
        try {
            const result = await authService.resendVerificationCode({
                ...req.body,
                ip: req.ip,
                userAgent: req.get('user-agent'),
            });

            res.json(result);
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/auth/me
     */
    async me(req, res) {
        res.json({
            success: true,
            data: req.client,
        });
    }

    /**
     * POST /api/auth/logout
     */
    async logout(req, res) {
        this.clearAuthCookie(res);
        this.clearStaffCookie(res);
        res.json({
            success: true,
            message: 'Logged out successfully',
        });
    }
}

module.exports = new AuthController();
