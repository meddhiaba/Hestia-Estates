const express = require('express');

const reviewController = require('../controllers/review.controller');
const { authenticateClient } = require('../middlewares/auth');
const { authenticateStaff } = require('../middlewares/staffAuth');
const { validate } = require('../middlewares/validate');
const { idParamValidation, upsertReviewValidation } = require('../validators/review.validator');

const router = express.Router();

/**
 * Public summaries
 */
router.get('/agents/:id/summary', idParamValidation, validate, reviewController.agentSummary);
router.get('/properties/:id/summary', idParamValidation, validate, reviewController.propertySummary);
router.get('/agents/:id/recent', authenticateStaff, idParamValidation, validate, reviewController.agentRecent);

/**
 * Client-authenticated endpoints
 */
router.get('/agents/:id/mine', authenticateClient, idParamValidation, validate, reviewController.myAgentReview);
router.post('/agents/:id', authenticateClient, idParamValidation, upsertReviewValidation, validate, reviewController.upsertAgentReview);

router.get('/properties/:id/mine', authenticateClient, idParamValidation, validate, reviewController.myPropertyReview);
router.post('/properties/:id', authenticateClient, idParamValidation, upsertReviewValidation, validate, reviewController.upsertPropertyReview);

module.exports = router;

