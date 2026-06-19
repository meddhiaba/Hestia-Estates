const { body, param, query } = require('express-validator');

const APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

const noteFieldValidation = body('notes')
    .optional({ nullable: true })
    .custom((value) => value === null || typeof value === 'string')
    .withMessage('Les notes doivent etre une chaine ou null')
    .custom((value) => value === null || String(value).length <= 4000)
    .withMessage('Les notes ne doivent pas depasser 4000 caracteres');

const createAppointmentValidation = [
    body('start_time')
        .notEmpty().withMessage('L\'heure de debut est requise')
        .isISO8601().withMessage('L\'heure de debut doit etre au format ISO 8601'),
    body('end_time')
        .notEmpty().withMessage('L\'heure de fin est requise')
        .isISO8601().withMessage('L\'heure de fin doit etre au format ISO 8601')
        .custom((endTime, { req }) => {
            if (new Date(endTime) <= new Date(req.body.start_time)) {
                throw new Error('L\'heure de fin doit etre apres l\'heure de debut');
            }
            return true;
        }),
    body('status')
        .optional()
        .isIn(APPOINTMENT_STATUSES).withMessage(`Le statut doit etre: ${APPOINTMENT_STATUSES.join(', ')}`),
    body('google_event_id')
        .optional()
        .isString(),
    noteFieldValidation,
    body('agent_id')
        .notEmpty().withMessage('L\'ID de l\'agent est requis')
        .isUUID().withMessage('L\'ID de l\'agent doit etre un UUID valide'),
    body('client_id')
        .optional()
        .isUUID().withMessage('L\'ID du client doit etre un UUID valide'),
    body('property_id')
        .notEmpty().withMessage('L\'ID du bien est requis')
        .isUUID().withMessage('L\'ID du bien doit etre un UUID valide'),
];

const updateAppointmentValidation = [
    param('id').isUUID().withMessage('L\'ID du rendez-vous doit etre un UUID valide'),
    body('start_time')
        .optional()
        .isISO8601().withMessage('L\'heure de debut doit etre au format ISO 8601'),
    body('end_time')
        .optional()
        .isISO8601().withMessage('L\'heure de fin doit etre au format ISO 8601'),
    body('status')
        .optional()
        .isIn(APPOINTMENT_STATUSES).withMessage(`Le statut doit etre: ${APPOINTMENT_STATUSES.join(', ')}`),
    body('google_event_id')
        .optional()
        .isString(),
    noteFieldValidation,
    body('agent_id')
        .optional()
        .isUUID().withMessage('L\'ID de l\'agent doit etre un UUID valide'),
    body('client_id')
        .optional()
        .isUUID().withMessage('L\'ID du client doit etre un UUID valide'),
    body('property_id')
        .optional()
        .isUUID().withMessage('L\'ID du bien doit etre un UUID valide'),
];

const requiredNoteValidation = [
    param('id').isUUID().withMessage('L\'ID du rendez-vous doit etre un UUID valide'),
    body('notes')
        .exists({ checkNull: true }).withMessage('Les notes sont requises')
        .custom((value) => value === null || typeof value === 'string')
        .withMessage('Les notes doivent etre une chaine ou null')
        .custom((value) => value === null || String(value).length <= 4000)
        .withMessage('Les notes ne doivent pas depasser 4000 caracteres'),
];

const updateAppointmentNoteValidation = [...requiredNoteValidation];
const updateAgentAppointmentNoteValidation = [...requiredNoteValidation];

const completeAppointmentValidation = [
    param('id').isUUID().withMessage('L\'ID du rendez-vous doit etre un UUID valide'),
    noteFieldValidation,
];

const appointmentIdValidation = [
    param('id').isUUID().withMessage('L\'ID du rendez-vous doit etre un UUID valide'),
];

const listAppointmentsValidation = [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('status').optional().isIn(APPOINTMENT_STATUSES),
    query('agent_id').optional().isUUID(),
    query('client_id').optional().isUUID(),
    query('property_id').optional().isUUID(),
    query('from_date').optional().isISO8601(),
    query('to_date').optional().isISO8601(),
];

module.exports = {
    createAppointmentValidation,
    updateAppointmentValidation,
    updateAppointmentNoteValidation,
    updateAgentAppointmentNoteValidation,
    completeAppointmentValidation,
    appointmentIdValidation,
    listAppointmentsValidation,
};
