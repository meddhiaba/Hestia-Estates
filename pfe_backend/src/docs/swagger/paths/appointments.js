const { APPOINTMENT_STATUSES } = require('../constants');

const appointmentsPaths = {
    '/appointments': {
        get: {
            tags: ['Appointments'],
            summary: 'List appointments',
            operationId: 'listAppointments',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, required: false },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, required: false },
                { name: 'status', in: 'query', schema: { type: 'string', enum: APPOINTMENT_STATUSES }, required: false },
                { name: 'agent_id', in: 'query', schema: { type: 'string', format: 'uuid' }, required: false },
                { name: 'client_id', in: 'query', schema: { type: 'string', format: 'uuid' }, required: false },
                { name: 'property_id', in: 'query', schema: { type: 'string', format: 'uuid' }, required: false },
                { name: 'from_date', in: 'query', schema: { type: 'string', format: 'date-time' }, required: false },
                { name: 'to_date', in: 'query', schema: { type: 'string', format: 'date-time' }, required: false },
            ],
            responses: {
                200: {
                    description: 'Appointments list',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { type: 'array', items: { $ref: '#/components/schemas/Appointment' } },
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
            tags: ['Appointments'],
            summary: 'Create appointment',
            operationId: 'createAppointment',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/CreateAppointmentRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Appointment created',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Appointment' },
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
                409: { $ref: '#/components/responses/Conflict' },
            },
        },
    },
    '/appointments/{id}': {
        get: {
            tags: ['Appointments'],
            summary: 'Get appointment by id',
            operationId: 'getAppointmentById',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Appointment detail',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/Appointment' },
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
            tags: ['Appointments'],
            summary: 'Update appointment',
            operationId: 'updateAppointment',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/UpdateAppointmentRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Appointment updated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/Appointment' },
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
                409: { $ref: '#/components/responses/Conflict' },
            },
        },
        delete: {
            tags: ['Appointments'],
            summary: 'Delete appointment',
            operationId: 'deleteAppointment',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
            responses: {
                200: {
                    description: 'Appointment deleted',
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
};

module.exports = appointmentsPaths;
