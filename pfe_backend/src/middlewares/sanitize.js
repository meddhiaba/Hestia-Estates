const xss = require('xss');

/**
 * Middleware that sanitizes all string inputs in req.body, req.query, and req.params
 * to prevent XSS attacks. Recursively sanitizes nested objects and arrays.
 */
const sanitizeInput = (req, res, next) => {
    // Handles sanitize.
    const sanitize = (obj) => {
        if (typeof obj === 'string') {
            return xss(obj.trim());
        }
        if (Array.isArray(obj)) {
            return obj.map(sanitize);
        }
        if (obj !== null && typeof obj === 'object') {
            const sanitized = {};
            for (const key of Object.keys(obj)) {
                sanitized[key] = sanitize(obj[key]);
            }
            return sanitized;
        }
        return obj;
    };

    if (req.body) req.body = sanitize(req.body);
    if (req.query) req.query = sanitize(req.query);
    if (req.params) req.params = sanitize(req.params);

    next();
};

module.exports = { sanitizeInput };
