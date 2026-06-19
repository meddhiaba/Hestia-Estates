const { body } = require('express-validator');

const SUPPORTED_LOCALES = ['en', 'fr', 'ar'];
const HISTORY_ROLES = ['user', 'assistant'];

const chatRecommendationValidation = [
    body('message')
        .notEmpty().withMessage('message is required')
        .bail()
        .isString().withMessage('message must be a string')
        .isLength({ min: 2, max: 2000 }).withMessage('message must be between 2 and 2000 characters'),
    body('history')
        .optional()
        .isArray({ max: 20 }).withMessage('history must be an array with at most 20 items'),
    body('history.*')
        .optional()
        .isObject().withMessage('history items must be objects'),
    body('history.*.role')
        .optional()
        .isIn(HISTORY_ROLES).withMessage(`history role must be one of: ${HISTORY_ROLES.join(', ')}`),
    body('history.*.content')
        .optional()
        .isString().withMessage('history content must be a string')
        .isLength({ min: 1, max: 2000 }).withMessage('history content must be between 1 and 2000 characters'),
    body('session_id')
        .optional()
        .isString().withMessage('session_id must be a string')
        .isLength({ min: 1, max: 128 }).withMessage('session_id must be between 1 and 128 characters'),
    body('locale')
        .optional()
        .isIn(SUPPORTED_LOCALES).withMessage(`locale must be one of: ${SUPPORTED_LOCALES.join(', ')}`),
];

module.exports = {
    chatRecommendationValidation,
    SUPPORTED_LOCALES,
};
