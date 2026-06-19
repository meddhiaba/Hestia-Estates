const { body, param, query } = require('express-validator');
const { EMAIL_NORMALIZE_OPTIONS } = require('./emailNormalization');

const SEARCH_EVENT_TYPES = ['SEARCH', 'VIEW', 'FILTER', 'CLICK'];
const PROPERTY_TRANSACTION_TYPES = ['SALE', 'RENT'];
const PROPERTY_TYPES = ['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL'];
const PROPERTY_GOUVERNORATES = [
    'ARIANA',
    'BEJA',
    'BEN_AROUS',
    'BIZERTE',
    'GABES',
    'GAFSA',
    'JENDOUBA',
    'KAIROUAN',
    'KASSERINE',
    'KEBILI',
    'KEF',
    'MAHDIA',
    'MANOUBA',
    'MEDENINE',
    'MONASTIR',
    'NABEUL',
    'SFAX',
    'SIDI_BOUZID',
    'SILIANA',
    'SOUSSE',
    'TATAOUINE',
    'TOZEUR',
    'TUNIS',
    'ZAGHOUAN',
];

const dashboardValidation = [
    query('limit')
        .optional()
        .isInt({ min: 1, max: 24 })
        .withMessage('limit must be between 1 and 24'),
];

const createFavoriteValidation = [
    body('property_id')
        .notEmpty()
        .withMessage('property_id is required')
        .bail()
        .isUUID()
        .withMessage('property_id must be a valid UUID'),
];

const favoritePropertyIdValidation = [
    param('propertyId')
        .isUUID()
        .withMessage('propertyId must be a valid UUID'),
];

const searchEventValidation = [
    body('event_type')
        .notEmpty()
        .withMessage('event_type is required')
        .bail()
        .isIn(SEARCH_EVENT_TYPES)
        .withMessage(`event_type must be one of: ${SEARCH_EVENT_TYPES.join(', ')}`),
    body('property_id')
        .optional({ nullable: true, checkFalsy: true })
        .isUUID()
        .withMessage('property_id must be a valid UUID'),
    body('search_text')
        .optional({ nullable: true })
        .isString()
        .withMessage('search_text must be a string')
        .isLength({ max: 255 })
        .withMessage('search_text must not exceed 255 characters'),
    body('transaction_type')
        .optional({ nullable: true, checkFalsy: true })
        .isIn(PROPERTY_TRANSACTION_TYPES)
        .withMessage(`transaction_type must be one of: ${PROPERTY_TRANSACTION_TYPES.join(', ')}`),
    body('type')
        .optional({ nullable: true, checkFalsy: true })
        .isIn(PROPERTY_TYPES)
        .withMessage(`type must be one of: ${PROPERTY_TYPES.join(', ')}`),
    body('gouvernorats')
        .optional({ nullable: true, checkFalsy: true })
        .isIn(PROPERTY_GOUVERNORATES)
        .withMessage('gouvernorats must be a valid value'),
    body('min_price')
        .optional({ nullable: true, checkFalsy: true })
        .isFloat({ min: 0 })
        .withMessage('min_price must be a positive number'),
    body('max_price')
        .optional({ nullable: true, checkFalsy: true })
        .isFloat({ min: 0 })
        .withMessage('max_price must be a positive number'),
];

const updateProfileValidation = [
    body().custom((_, { req }) => {
        const hasUpdatableField = ['first_name', 'last_name', 'email', 'phone', 'remove_photo'].some(
            (field) => req.body[field] !== undefined
        ) || Boolean(req.file);

        if (!hasUpdatableField) {
            throw new Error('Provide at least one field: first_name, last_name, email, phone, remove_photo, or photo');
        }

        return true;
    }),
    body('first_name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('first_name must be between 2 and 100 characters'),
    body('last_name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('last_name must be between 2 and 100 characters'),
    body('email')
        .optional()
        .isEmail()
        .withMessage('email must be valid')
        .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
    body('phone')
        .optional({ nullable: true, checkFalsy: true })
        .custom((value) => {
            const text = String(value || '').trim();
            if (!text) return true;
            return /^[+0-9()\s-]{6,20}$/.test(text);
        })
        .withMessage('phone must be valid'),
    body('verification_code')
        .optional()
        .isString()
        .withMessage('verification_code must be a string')
        .isLength({ min: 4, max: 12 })
        .withMessage('verification_code must be between 4 and 12 characters'),
    body('remove_photo')
        .optional()
        .isBoolean()
        .withMessage('remove_photo must be a boolean')
        .toBoolean(),
];

const changePasswordValidation = [
    body('current_password')
        .optional()
        .isString()
        .withMessage('current_password must be a string')
        .isLength({ min: 8, max: 255 })
        .withMessage('current_password must be between 8 and 255 characters'),
    body('new_password')
        .notEmpty()
        .withMessage('new_password is required')
        .bail()
        .isString()
        .withMessage('new_password must be a string')
        .isLength({ min: 8, max: 255 })
        .withMessage('new_password must be between 8 and 255 characters'),
    body('new_password').custom((value, { req }) => {
        if (req.body.current_password && value === req.body.current_password) {
            throw new Error('new_password must be different from current_password');
        }
        return true;
    }),
];

module.exports = {
    dashboardValidation,
    createFavoriteValidation,
    favoritePropertyIdValidation,
    searchEventValidation,
    updateProfileValidation,
    changePasswordValidation,
};
