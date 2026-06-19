const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Middleware that checks for validation errors from express-validator.
 * If errors exist, throws a 400 BadRequest with structured error details.
 */
const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const extractedErrors = errors.array().map((err) => ({
            field: err.path,
            location: err.location,
            where: err.location ? `${err.location}.${err.path}` : err.path,
            message: err.msg,
            value: err.value,
        }));

        throw ApiError.badRequest('Erreurs de validation', extractedErrors);
    }

    next();
};

module.exports = { validate };
