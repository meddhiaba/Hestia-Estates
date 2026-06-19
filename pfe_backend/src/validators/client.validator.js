const { body, param, query } = require('express-validator');
const { EMAIL_NORMALIZE_OPTIONS } = require('./emailNormalization');
const ARCHIVE_STATUSES = ['all', 'unarchived', 'archived'];
const PRESENCE_FILTERS = ['yes', 'no'];
const CLIENT_SORT_FIELDS = ['created_at', 'first_name', 'last_name', 'email'];

const createClientValidation = [
    body('first_name')
        .notEmpty().withMessage('Le prénom est requis')
        .isLength({ min: 2, max: 100 }).withMessage('Le prénom doit contenir entre 2 et 100 caractères'),
    body('last_name')
        .notEmpty().withMessage('Le nom est requis')
        .isLength({ min: 2, max: 100 }).withMessage('Le nom doit contenir entre 2 et 100 caractères'),
    body('telegram_id')
        .optional()
        .isString().withMessage('L\'ID Telegram doit être une chaîne'),
    body('phone')
        .optional()
        .isMobilePhone().withMessage('Le numéro de téléphone doit être valide'),
    body('email')
        .optional()
        .isEmail().withMessage('L\'email doit être valide')
        .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
];

const updateClientValidation = [
    param('id').isUUID().withMessage('L\'ID du client doit être un UUID valide'),
    body('first_name')
        .optional()
        .isLength({ min: 2, max: 100 }).withMessage('Le prénom doit contenir entre 2 et 100 caractères'),
    body('last_name')
        .optional()
        .isLength({ min: 2, max: 100 }).withMessage('Le nom doit contenir entre 2 et 100 caractères'),
    body('telegram_id')
        .optional()
        .isString(),
    body('phone')
        .optional()
        .isMobilePhone().withMessage('Le numéro de téléphone doit être valide'),
    body('email')
        .optional()
        .isEmail().withMessage('L\'email doit être valide')
        .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
];

const clientIdValidation = [
    param('id').isUUID().withMessage('L\'ID du client doit être un UUID valide'),
];

const listClientsValidation = [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('search').optional().isString(),
    query('archive_status').optional().isIn(ARCHIVE_STATUSES),
    query('has_email').optional().isIn(PRESENCE_FILTERS),
    query('has_phone').optional().isIn(PRESENCE_FILTERS),
    query('has_telegram').optional().isIn(PRESENCE_FILTERS),
    query('sort_by').optional().isIn(CLIENT_SORT_FIELDS),
    query('sort_order').optional().isIn(['asc', 'desc']),
];

module.exports = {
    createClientValidation,
    updateClientValidation,
    clientIdValidation,
    listClientsValidation,
};
