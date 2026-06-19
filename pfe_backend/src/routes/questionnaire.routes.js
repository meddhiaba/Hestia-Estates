const express = require('express');
const router = express.Router();
const questionnaireController = require('../controllers/Questionnaire.controller ');
const { authenticateStaff, requireStaffRole } = require('../middlewares/staffAuth');
const { authenticateClient } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const {
  submitAnswersValidation,
  listSubmissionsValidation,
  getSubmissionValidation,
  getPropertyBookingStatusValidation,
} = require('../validators/Questionnaire.validation ');

/**
 * GET /api/questionnaires/properties/:propertyId/booking-status
 * Client checks whether this property should skip questionnaire.
 *
 * IMPORTANT:
 * Must be declared before '/:questionnaireId/submissions',
 * otherwise "properties" may be treated as questionnaireId.
 */
router.get(
  '/properties/:propertyId/booking-status',
  authenticateClient,
  getPropertyBookingStatusValidation,
  validate,
  questionnaireController.getPropertyBookingStatus
);

/**
 * POST /api/questionnaires/:questionnaireId/submissions
 * Client submits their answers for a property questionnaire.
 * appointment_id is optional — can be linked after booking is created.
 */
router.post(
  '/:questionnaireId/submissions',
  authenticateClient,
  submitAnswersValidation,
  validate,
  questionnaireController.submitAnswers
);

/**
 * GET /api/questionnaires/:questionnaireId/submissions
 * Admin lists all submissions for a given questionnaire, with client info and answer count.
 */
router.get(
  '/:questionnaireId/submissions',
  listSubmissionsValidation,
  validate,
  questionnaireController.listSubmissions
);

/**
 * GET /api/questionnaires/:questionnaireId/submissions/:submissionId
 * Admin/Agent views a single submission with all answers fully resolved.
 */
router.get(
  '/:questionnaireId/submissions/:submissionId',
  getSubmissionValidation,
  validate,
  questionnaireController.getSubmission
);

module.exports = router;
