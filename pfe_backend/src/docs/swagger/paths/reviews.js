const reviewPaths = {
    '/reviews/agents/{id}/summary': {
        get: {
            tags: ['Reviews'],
            summary: 'Get agent rating summary',
            operationId: 'getAgentReviewSummary',
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            responses: {
                200: {
                    description: 'Agent summary',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/ReviewSummary' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
    '/reviews/properties/{id}/summary': {
        get: {
            tags: ['Reviews'],
            summary: 'Get property rating summary',
            operationId: 'getPropertyReviewSummary',
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            responses: {
                200: {
                    description: 'Property summary',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/ReviewSummary' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
    '/reviews/agents/{id}/mine': {
        get: {
            tags: ['Reviews'],
            summary: 'Get my agent review',
            operationId: 'getMyAgentReview',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            responses: {
                200: {
                    description: 'My review (or null)',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/AgentReviewNullable' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/reviews/properties/{id}/mine': {
        get: {
            tags: ['Reviews'],
            summary: 'Get my property review',
            operationId: 'getMyPropertyReview',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            responses: {
                200: {
                    description: 'My review (or null)',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/PropertyReviewNullable' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/reviews/agents/{id}': {
        post: {
            tags: ['Reviews'],
            summary: 'Create/update my agent review',
            operationId: 'upsertMyAgentReview',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpsertReviewRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Review saved',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string', example: 'Review saved' },
                                    data: { $ref: '#/components/schemas/AgentReview' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
    '/reviews/properties/{id}': {
        post: {
            tags: ['Reviews'],
            summary: 'Create/update my property review',
            operationId: 'upsertMyPropertyReview',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string', format: 'uuid' },
                },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpsertReviewRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Review saved',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string', example: 'Review saved' },
                                    data: { $ref: '#/components/schemas/PropertyReview' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
};

module.exports = reviewPaths;
