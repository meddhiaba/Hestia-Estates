const express = require('express');

const recommendationController = require('../controllers/recommendation.controller');
const { authenticateClientOptional } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { chatRecommendationValidation } = require('../validators/recommendation.validator');

const router = express.Router();

/**
 * POST /api/recommendations/chat
 * Public endpoint with optional client personalization when auth token exists.
 */
router.post(
    '/chat',
    authenticateClientOptional,
    chatRecommendationValidation,
    validate,
    recommendationController.chat
);

module.exports = router;
