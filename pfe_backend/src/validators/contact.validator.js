const { body } = require('express-validator');

const consultationRequestValidation = [
    body('first_name')
        .trim()
        .notEmpty().withMessage('first_name is required')
        .bail()
        .isLength({ min: 1, max: 80 }).withMessage('first_name must be between 1 and 80 characters'),
    body('last_name')
        .trim()
        .notEmpty().withMessage('last_name is required')
        .bail()
        .isLength({ min: 1, max: 80 }).withMessage('last_name must be between 1 and 80 characters'),
    body('email')
        .trim()
        .notEmpty().withMessage('email is required')
        .bail()
        .isEmail().withMessage('email must be a valid email address')
        .normalizeEmail(),
    body('phone')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ min: 6, max: 30 }).withMessage('phone must be between 6 and 30 characters'),
    body('message')
        .trim()
        .notEmpty().withMessage('message is required')
        .bail()
        .isLength({ min: 2, max: 3000 }).withMessage('message must be between 2 and 3000 characters'),
];

module.exports = {
    consultationRequestValidation,
};
