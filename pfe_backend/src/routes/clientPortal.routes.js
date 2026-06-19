const express = require('express');

const clientPortalController = require('../controllers/clientPortal.controller');
const { authenticateClient, authenticateClientOptional } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { uploadProfilePhoto } = require('../middlewares/profileUpload');
const {
    dashboardValidation,
    createFavoriteValidation,
    favoritePropertyIdValidation,
    searchEventValidation,
    updateProfileValidation,
    changePasswordValidation,
} = require('../validators/clientPortal.validator');

const router = express.Router();

/**
 * GET /api/client-portal/dashboard
 */
router.get('/dashboard', authenticateClient, dashboardValidation, validate, clientPortalController.dashboard);

/**
 * GET /api/client-portal/favorites
 */
router.get('/favorites', authenticateClientOptional, clientPortalController.listFavorites);

/**
 * POST /api/client-portal/favorites
 */
router.post('/favorites', authenticateClient, createFavoriteValidation, validate, clientPortalController.addFavorite);

/**
 * GET /api/client-portal/favorites/:propertyId/status
 */
router.get('/favorites/:propertyId/status', authenticateClientOptional, favoritePropertyIdValidation, validate, clientPortalController.favoriteStatus);

/**
 * DELETE /api/client-portal/favorites/:propertyId
 */
router.delete('/favorites/:propertyId', authenticateClient, favoritePropertyIdValidation, validate, clientPortalController.removeFavorite);

/**
 * POST /api/client-portal/search-events
 */
router.post('/search-events', authenticateClient, searchEventValidation, validate, clientPortalController.trackSearchEvent);

/**
 * PUT /api/client-portal/profile
 */
router.put('/profile', authenticateClient, uploadProfilePhoto.single('photo'), updateProfileValidation, validate, clientPortalController.updateProfile);

/**
 * POST /api/client-portal/change-password
 */
router.post('/change-password', authenticateClient, changePasswordValidation, validate, clientPortalController.changePassword);

module.exports = router;
