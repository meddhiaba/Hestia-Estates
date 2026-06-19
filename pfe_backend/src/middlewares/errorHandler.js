const ApiError = require('../utils/ApiError');

/**
 * Global error handling middleware.
 * Catches all errors thrown in the app and returns a structured JSON response.
 */
const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal server error';
    let errors = err.errors || [];
    const where = {
        method: req.method,
        path: req.originalUrl,
    };

    if (err.code === 'P2002') {
        statusCode = 409;
        const target = err.meta?.target;
        message = `A record with this value already exists${target ? ` (${target})` : ''}`;
    }

    if (err.code === 'P2025') {
        statusCode = 404;
        message = 'Record not found';
    }

    if (err.code === 'P2003') {
        statusCode = 400;
        message = 'Foreign key constraint violation';
    }

    if (process.env.NODE_ENV === 'development') {
        console.error('Error:', {
            statusCode,
            message,
            stack: err.stack,
            errors,
        });
    }

    res.status(statusCode).json({
        success: false,
        status: statusCode,
        message,
        ...(errors.length > 0 && { errors }),
        ...(err.code && { error_code: err.code }),
        where,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
};

module.exports = { errorHandler };
