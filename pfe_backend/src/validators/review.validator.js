const { body, param } = require('express-validator');

const idParamValidation = [
    param('id')
        .notEmpty().withMessage('ID is required')
        .isUUID().withMessage('Invalid ID format'),
];

const upsertReviewValidation = [
    body('score')
        .notEmpty().withMessage('Score is required')
        .isInt({ min: 1, max: 5 }).withMessage('Score must be between 1 and 5'),
    body('comment')
        .optional({ nullable: true })
        .isString().withMessage('Comment must be a string')
        .isLength({ max: 1000 }).withMessage('Comment too long (max 1000 chars)'),
    body('appointment_id')
        .optional({ nullable: true })
        .isUUID().withMessage('appointment_id must be a UUID'),
    body('appointmentId')
        .optional({ nullable: true })
        .isUUID().withMessage('appointmentId must be a UUID'),
];

module.exports = { idParamValidation, upsertReviewValidation };

