const healthPaths = {
    '/health': {
        get: {
            tags: ['Health'],
            summary: 'Health check',
            operationId: 'healthCheck',
            responses: {
                200: {
                    description: 'API is running',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string', example: 'API is running' },
                                    timestamp: { type: 'string', format: 'date-time' },
                                },
                                required: ['success', 'message', 'timestamp'],
                            },
                        },
                    },
                },
            },
        },
    },
};

module.exports = healthPaths;

