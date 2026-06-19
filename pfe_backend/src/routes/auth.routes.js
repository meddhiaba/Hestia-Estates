const express = require('express');

const authController = require('../controllers/auth.controller');
const passwordResetService = require('../services/passwordReset.service');
const { authenticateClient } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { requireRecaptcha } = require('../middlewares/recaptcha');
const { registerValidation, loginValidation, googleLoginValidation, resendCodeValidation } = require('../validators/auth.validator');
const {
    passwordResetRequestValidation,
    passwordResetConfirmValidation,
} = require('../validators/passwordReset.validator');

const router = express.Router();
// Handles has verification code.
const hasVerificationCode = (req) => Boolean(String(req.body?.verification_code || '').trim());
// Handles is google resend flow.
const isGoogleResendFlow = (req) => String(req.body?.flow || '').trim().toUpperCase() === 'GOOGLE';

/**
 * POST /api/auth/register
 */
router.post('/register', requireRecaptcha({ skipWhen: hasVerificationCode }), registerValidation, validate, authController.register);

/**
 * POST /api/auth/login
 */
router.post('/login', requireRecaptcha({ skipWhen: hasVerificationCode }), loginValidation, validate, authController.login);

/**
 * POST /api/auth/google
 */
router.post('/google', googleLoginValidation, validate, authController.googleLogin);

/**
 * POST /api/auth/resend-code
 */
router.post(
    '/resend-code',
    requireRecaptcha({ skipWhen: isGoogleResendFlow }),
    resendCodeValidation,
    validate,
    authController.resendCode
);

/**
 * POST /api/auth/password-reset/request
 */
router.post('/password-reset/request',
    requireRecaptcha(),
    passwordResetRequestValidation,
    validate,
    async (req, res, next) => {
        try {
            const result = await passwordResetService.requestClientReset({
                email: req.body.email,
                ip: req.ip,
                userAgent: req.get('user-agent'),
            });
            res.json(result);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * POST /api/auth/password-reset/confirm
 */
router.post('/password-reset/confirm',
    requireRecaptcha(),
    passwordResetConfirmValidation,
    validate,
    async (req, res, next) => {
        try {
            const result = await passwordResetService.confirmClientReset(req.body);
            res.json(result);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * GET /api/auth/me
 */
router.get('/me', authenticateClient, authController.me);

/**
 * POST /api/auth/logout
 */
router.post('/logout', authenticateClient, authController.logout);

module.exports = router;
