const conversationsPaths = {
    '/conversations': {
        get: {
            tags: ['Conversations'],
            summary: 'List conversations',
            operationId: 'listConversations',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
                { name: 'client_id', in: 'query', schema: { type: 'string', format: 'uuid' }, required: false },
            ],
            responses: {
                200: {
                    description: 'Conversations list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Conversation' } },
                                    pagination: { $ref: '#/components/schemas/Pagination' },
                                },
                                required: ['success', 'data', 'pagination'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
            },
        },
        post: {
            tags: ['Conversations'],
            summary: 'Create conversation',
            operationId: 'createConversation',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/CreateConversationRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Conversation created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Conversation' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
    '/conversations/{id}': {
        get: {
            tags: ['Conversations'],
            summary: 'Get conversation by id',
            operationId: 'getConversationById',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Conversation detail (includes messages)',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/Conversation' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
        put: {
            tags: ['Conversations'],
            summary: 'Update conversation',
            operationId: 'updateConversation',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpdateConversationRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Conversation updated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Conversation' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
        delete: {
            tags: ['Conversations'],
            summary: 'Delete conversation',
            operationId: 'deleteConversation',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Conversation deleted',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                },
                                required: ['success', 'message'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
    '/conversations/{id}/messages': {
        post: {
            tags: ['Conversations'],
            summary: 'Add message to conversation',
            operationId: 'addConversationMessage',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/AddMessageRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Message created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Message' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
        get: {
            tags: ['Conversations'],
            summary: 'List conversation messages',
            operationId: 'listConversationMessages',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
            ],
            responses: {
                200: {
                    description: 'Messages list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Message' } },
                                    pagination: { $ref: '#/components/schemas/Pagination' },
                                },
                                required: ['success', 'data', 'pagination'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
                403: { $ref: '#/components/responses/Forbidden' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
};

module.exports = conversationsPaths;
