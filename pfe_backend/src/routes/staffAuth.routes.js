const express = require('express');

const staffAuthController = require('../controllers/staffAuth.controller');
const passwordResetService = require('../services/passwordReset.service');
const { authenticateStaff, requireStaffRole } = require('../middlewares/staffAuth');
const { requireRecaptcha } = require('../middlewares/recaptcha');
const { validate } = require('../middlewares/validate');
const { uploadProfilePhoto } = require('../middlewares/profileUpload');
const {
    staffPasswordResetRequestValidation,
    staffPasswordResetConfirmValidation,
} = require('../validators/passwordReset.validator');
const {
    updateAgentOwnProfileValidation,
    changeAgentOwnPasswordValidation,
} = require('../validators/staffProfile.validator');

const router = express.Router();

/**
 * POST /api/staff/auth/login
 */
router.post('/login',requireRecaptcha(),staffAuthController.login);

/**
 * POST /api/staff/auth/password-reset/request
 */
router.post(
    '/password-reset/request',
    requireRecaptcha(),
    staffPasswordResetRequestValidation,
    validate,
    async (req, res, next) => {
        try {
            const result = await passwordResetService.requestStaffReset({
                type: req.body.type,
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
 * POST /api/staff/auth/password-reset/confirm
 */
router.post(
    '/password-reset/confirm',
    staffPasswordResetConfirmValidation,
    validate,
    async (req, res, next) => {
        try {
            const result = await passwordResetService.confirmStaffReset(req.body);
            res.json(result);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * GET /api/staff/auth/me
 */
router.get('/me', authenticateStaff, staffAuthController.me);

/**
 * POST /api/staff/auth/logout
 */
router.post('/logout', authenticateStaff, staffAuthController.logout);

/**
 * GET /api/staff/auth/profile
 */
router.get('/profile', authenticateStaff, requireStaffRole('AGENT'), staffAuthController.profile);

/**
 * PUT /api/staff/auth/profile
 */
router.put(
    '/profile',
    authenticateStaff,
    requireStaffRole('AGENT'),
    uploadProfilePhoto.single('photo'),
    updateAgentOwnProfileValidation,
    validate,
    staffAuthController.updateProfile
);

/**
 * POST /api/staff/auth/change-password
 */
router.post(
    '/change-password',
    authenticateStaff,
    requireStaffRole('AGENT'),
    changeAgentOwnPasswordValidation,
    validate,
    staffAuthController.changePassword
);

module.exports = router;
