const responses = {
    BadRequest: {
        description: 'Bad request / validation errors',
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
        },
    },
    Unauthorized: {
        description: 'Unauthorized (missing/invalid/expired token)',
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
        },
    },
    Forbidden: {
        description: 'Forbidden',
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
        },
    },
    NotFound: {
        description: 'Resource not found',
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
        },
    },
    Conflict: {
        description: 'Conflict (duplicate, time slot already taken, etc.)',
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
        },
    },
};

module.exports = responses;
