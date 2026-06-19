const { body, param, query } = require('express-validator');
const { EMAIL_NORMALIZE_OPTIONS } = require('./emailNormalization');
const {
    normalizeTimeInput,
    resolveWorkingHoursRange,
    workingHoursValidationErrorMessage,
} = require('../utils/workingHours');

const AGENT_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETED'];
const ARCHIVE_STATUSES = ['all', 'unarchived', 'archived'];
const WORKING_HOURS_FORMAT_MESSAGE = "Le format de l'heure doit etre HH:MM ou HH:MM:SS";

// Validates working hours payload.
function validateWorkingHoursPayload(req) {
    const resolved = resolveWorkingHoursRange(
        req.body.working_hours_start,
        req.body.working_hours_end,
        { defaultWhenMissing: true }
    );
    if (!resolved.ok) {
        throw new Error(workingHoursValidationErrorMessage(resolved.error));
    }
    return true;
}

const createAgentValidation = [
    body('first_name')
        .notEmpty().withMessage('Le prenom est requis')
        .isLength({ min: 2, max: 100 }).withMessage('Le prenom doit contenir entre 2 et 100 caracteres'),
    body('last_name')
        .notEmpty().withMessage('Le nom est requis')
        .isLength({ min: 2, max: 100 }).withMessage('Le nom doit contenir entre 2 et 100 caracteres'),
    body('email')
        .notEmpty().withMessage("L'email est requis")
        .isEmail().withMessage("L'email doit etre valide")
        .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
    body('phone')
        .optional()
        .isMobilePhone().withMessage('Le numero de telephone doit etre valide'),
    body('google_calendar_id')
        .optional({ nullable: true })
        .isString().withMessage("L'ID Google Calendar doit etre une chaine"),
    body('working_days')
        .notEmpty().withMessage('Les jours de travail sont requis')
        .isArray().withMessage('Les jours de travail doivent etre un tableau')
        .custom((arr) => arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
        .withMessage('Les jours doivent etre des entiers entre 0 (dimanche) et 6 (samedi)'),
    body('working_hours_start')
        .optional()
        .custom((value) => Boolean(normalizeTimeInput(value)))
        .withMessage(WORKING_HOURS_FORMAT_MESSAGE),
    body('working_hours_end')
        .optional()
        .custom((value) => Boolean(normalizeTimeInput(value)))
        .withMessage(WORKING_HOURS_FORMAT_MESSAGE),
    body()
        .custom((_, { req }) => validateWorkingHoursPayload(req)),
    body('timezone')
        .optional()
        .isString().withMessage('Le fuseau horaire doit etre une chaine'),
    body('status')
        .optional()
        .isIn(AGENT_STATUSES).withMessage(`Le statut doit etre: ${AGENT_STATUSES.join(', ')}`),
    body('deleted_at')
        .optional({ nullable: true })
        .custom((value) => value === null || !Number.isNaN(Date.parse(value)))
        .withMessage('La date de suppression doit etre null ou une date valide'),
];

const updateAgentValidation = [
    param('id').isUUID().withMessage("L'ID de l'agent doit etre un UUID valide"),
    body('first_name')
        .optional()
        .isLength({ min: 2, max: 100 }).withMessage('Le prenom doit contenir entre 2 et 100 caracteres'),
    body('last_name')
        .optional()
        .isLength({ min: 2, max: 100 }).withMessage('Le nom doit contenir entre 2 et 100 caracteres'),
    body('email')
        .optional()
        .isEmail().withMessage("L'email doit etre valide")
        .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
    body('phone')
        .optional()
        .isMobilePhone().withMessage('Le numero de telephone doit etre valide'),
    body('google_calendar_id')
        .optional({ nullable: true })
        .isString(),
    body('working_days')
        .optional()
        .isArray()
        .custom((arr) => arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
        .withMessage('Les jours doivent etre des entiers entre 0 et 6'),
    body('working_hours_start')
        .optional()
        .custom((value) => Boolean(normalizeTimeInput(value)))
        .withMessage(WORKING_HOURS_FORMAT_MESSAGE),
    body('working_hours_end')
        .optional()
        .custom((value) => Boolean(normalizeTimeInput(value)))
        .withMessage(WORKING_HOURS_FORMAT_MESSAGE),
    body()
        .custom((_, { req }) => validateWorkingHoursPayload(req)),
    body('timezone')
        .optional({ nullable: true })
        .isString(),
    body('status')
        .optional()
        .isIn(AGENT_STATUSES).withMessage(`Le statut doit etre: ${AGENT_STATUSES.join(', ')}`),
];

const agentIdValidation = [
    param('id').isUUID().withMessage("L'ID de l'agent doit etre un UUID valide"),
];

const listAgentsValidation = [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('status').optional().isIn(AGENT_STATUSES),
    query('archive_status').optional().isIn(ARCHIVE_STATUSES),
    query('search').optional().isString(),
];

module.exports = {
    createAgentValidation,
    updateAgentValidation,
    agentIdValidation,
    listAgentsValidation,
};
