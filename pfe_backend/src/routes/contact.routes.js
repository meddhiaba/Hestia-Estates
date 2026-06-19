const express = require('express');

const contactController = require('../controllers/contact.controller');
const { validate } = require('../middlewares/validate');
const { consultationRequestValidation } = require('../validators/contact.validator');

const router = express.Router();

/**
 * POST /api/contact/consultation
 * Public endpoint used by website "Contact Us" form.
 */
router.post('/consultation', consultationRequestValidation, validate, contactController.sendConsultationRequest);

module.exports = router;
