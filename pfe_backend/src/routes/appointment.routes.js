const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointment.controller');
const { validate } = require('../middlewares/validate');
const {
    createAppointmentValidation,
    updateAppointmentValidation,
    updateAppointmentNoteValidation,
    updateAgentAppointmentNoteValidation,
    completeAppointmentValidation,
    appointmentIdValidation,
    listAppointmentsValidation,
} = require('../validators/appointment.validator');
const { authenticateAnyUser, requireAnyRole } = require('../middlewares/anyAuth');

router.use(authenticateAnyUser, requireAnyRole("ADMIN", "AGENT", "CLIENT"));


/**
 * GET /api/appointments
 * List all appointments
 */
router.get('/', listAppointmentsValidation, validate, appointmentController.list);

/**
 * PATCH /api/appointments/:id/cancel
 * Agent appointment cancellation without soft-delete
 */
router.patch('/:id/cancel', appointmentIdValidation, validate, appointmentController.cancel);

/**
 * PATCH /api/appointments/:id/complete
 * Agent appointment completion without rescheduling rights.
 */
router.patch(
    '/:id/complete',
    requireAnyRole("AGENT"),
    completeAppointmentValidation,
    validate,
    appointmentController.complete
);

/**
 * PATCH /api/appointments/:id/note
 * Client-only note update endpoint
 */
router.patch(
    '/:id/note',
    requireAnyRole("CLIENT"),
    updateAppointmentNoteValidation,
    validate,
    appointmentController.updateNote
);

/**
 * PATCH /api/appointments/:id/agent-note
 * Agent-only note update endpoint
 */
router.patch(
    '/:id/agent-note',
    requireAnyRole("AGENT"),
    updateAgentAppointmentNoteValidation,
    validate,
    appointmentController.updateAgentNote
);

/**
 * GET /api/appointments/:id
 * Get a single appointment
 */
router.get('/:id', appointmentIdValidation, validate, appointmentController.getById);

/**
 * POST /api/appointments
 * Create a new appointment
 */
router.post('/', createAppointmentValidation, validate, appointmentController.create);

/**
 * PUT /api/appointments/:id
 * Update an appointment
 */
router.put('/:id', updateAppointmentValidation, validate, appointmentController.update);

/**
 * DELETE /api/appointments/:id
 * Delete an appointment
 */
router.delete('/:id', requireAnyRole("ADMIN"), appointmentIdValidation, validate, appointmentController.delete);

module.exports = router;
