const clientsPaths = {
    '/clients': {
        get: {
            tags: ['Clients'],
            summary: 'List clients',
            operationId: 'listClients',
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
                { name: 'search', in: 'query', schema: { type: 'string' }, required: false },
            ],
            responses: {
                200: {
                    description: 'Clients list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Client' } },
                                    pagination: { $ref: '#/components/schemas/Pagination' },
                                },
                                required: ['success', 'data', 'pagination'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
            },
        },
        post: {
            tags: ['Clients'],
            summary: 'Create client',
            operationId: 'createClient',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/CreateClientRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Client created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Client' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                409: { $ref: '#/components/responses/Conflict' },
            },
        },
    },
    '/clients/{id}': {
        get: {
            tags: ['Clients'],
            summary: 'Get client by id',
            operationId: 'getClientById',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Client detail',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/Client' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
        put: {
            tags: ['Clients'],
            summary: 'Update client',
            operationId: 'updateClient',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpdateClientRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Client updated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Client' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                404: { $ref: '#/components/responses/NotFound' },
                409: { $ref: '#/components/responses/Conflict' },
            },
        },
        delete: {
            tags: ['Clients'],
            summary: 'Delete client',
            operationId: 'deleteClient',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Client deleted',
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
                404: { $ref: '#/components/responses/NotFound' },
            },
        },
    },
};

module.exports = clientsPaths;
