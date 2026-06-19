const { GOVERNORATES, PROPERTY_STATUSES, OFFER_TYPES, TRANSACTION_TYPES, PROPERTY_TYPES } = require('../constants');

const propertiesPaths = {
    '/properties': {
        get: {
            tags: ['Properties'],
            summary: 'List properties (public catalogue)',
            operationId: 'listProperties',
            description:
                'Catalogue public. Par défaut, filtre `status=AVAILABLE` et `offer_type=ACTIVE` si non fournis.',
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
                {
                    name: 'ids',
                    in: 'query',
                    schema: { type: 'string', example: 'uuid1,uuid2,uuid3' },
                    required: false,
                    description: 'Comma-separated list of property IDs (for comparison)',
                },
                { name: 'status', in: 'query', schema: { type: 'string', enum: PROPERTY_STATUSES }, required: false },
                { name: 'offer_type', in: 'query', schema: { type: 'string', enum: OFFER_TYPES }, required: false },
                {
                    name: 'transaction_type',
                    in: 'query',
                    schema: { type: 'string', enum: TRANSACTION_TYPES },
                    required: false,
                },
                { name: 'type', in: 'query', schema: { type: 'string', enum: PROPERTY_TYPES }, required: false },
                {
                    name: 'gouvernorats',
                    in: 'query',
                    schema: { type: 'string', enum: GOVERNORATES },
                    required: false,
                },
                { name: 'agent_id', in: 'query', schema: { type: 'string', format: 'uuid' }, required: false },
                { name: 'min_price', in: 'query', schema: { type: 'string' }, required: false },
                { name: 'max_price', in: 'query', schema: { type: 'string' }, required: false },
                { name: 'min_surface', in: 'query', schema: { type: 'string' }, required: false },
                { name: 'max_surface', in: 'query', schema: { type: 'string' }, required: false },
                { name: 'search', in: 'query', schema: { type: 'string' }, required: false },
                {
                    name: 'sort_by',
                    in: 'query',
                    schema: { type: 'string', enum: ['price', 'surface', 'created_at', 'title'] },
                    required: false,
                },
                {
                    name: 'sort_order',
                    in: 'query',
                    schema: { type: 'string', enum: ['asc', 'desc'] },
                    required: false,
                },
            ],
            responses: {
                200: {
                    description: 'Properties list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Property' } },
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
            tags: ['Properties'],
            summary: 'Create property',
            operationId: 'createProperty',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/CreatePropertyRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Property created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Property' },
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
    },
    '/properties/{id}': {
        get: {
            tags: ['Properties'],
            summary: 'Get property by id (public)',
            operationId: 'getPropertyById',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Property detail',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/Property' },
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
            tags: ['Properties'],
            summary: 'Update property',
            operationId: 'updateProperty',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpdatePropertyRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Property updated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Property' },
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
            tags: ['Properties'],
            summary: 'Delete property',
            operationId: 'deleteProperty',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Property deleted',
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
    '/properties/{id}/similar': {
        get: {
            tags: ['Properties'],
            summary: 'Get similar properties',
            operationId: 'getSimilarProperties',
            parameters: [
                { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
                { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 12 } },
            ],
            responses: {
                200: {
                    description: 'Similar properties',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Property' } },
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
    },
};

module.exports = propertiesPaths;
