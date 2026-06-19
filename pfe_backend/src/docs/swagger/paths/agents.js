const { AGENT_STATUSES } = require('../constants');

const agentsPaths = {
    '/agents': {
        get: {
            tags: ['Agents'],
            summary: 'List agents',
            operationId: 'listAgents',
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
                { name: 'status', in: 'query', schema: { type: 'string', enum: AGENT_STATUSES }, required: false },
                { name: 'search', in: 'query', schema: { type: 'string' }, required: false },
            ],
            responses: {
                200: {
                    description: 'Agents list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/AgentWithCounts' } },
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
            tags: ['Agents'],
            summary: 'Create agent',
            operationId: 'createAgent',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/CreateAgentRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Agent created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Agent' },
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
    '/agents/{id}': {
        get: {
            tags: ['Agents'],
            summary: 'Get agent by id',
            operationId: 'getAgentById',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Agent detail',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/AgentDetail' },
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
            tags: ['Agents'],
            summary: 'Update agent',
            operationId: 'updateAgent',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpdateAgentRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Agent updated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Agent' },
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
            tags: ['Agents'],
            summary: 'Delete agent',
            operationId: 'deleteAgent',
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Agent deleted',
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

module.exports = agentsPaths;
