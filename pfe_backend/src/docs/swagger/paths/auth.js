const authPaths = {
    '/auth/register': {
        post: {
            tags: ['Auth'],
            summary: 'Register client',
            operationId: 'registerClient',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/ClientRegisterRequest' },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Client registered',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/ClientAuthCookieResult' },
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
    '/auth/login': {
        post: {
            tags: ['Auth'],
            summary: 'Login client',
            operationId: 'loginClient',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/ClientLoginRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Client logged in',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/ClientAuthCookieResult' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/auth/google': {
        post: {
            tags: ['Auth'],
            summary: 'Login client with Google',
            operationId: 'loginClientWithGoogle',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/ClientGoogleLoginRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Google login completed or verification challenge returned',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: { $ref: '#/components/schemas/ClientAuthCookieResult' },
                                },
                                required: ['success'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/auth/resend-code': {
        post: {
            tags: ['Auth'],
            summary: 'Resend verification code',
            operationId: 'resendClientVerificationCode',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/ClientResendCodeRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Verification challenge returned',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    message: { type: 'string' },
                                    data: {
                                        type: 'object',
                                        additionalProperties: true,
                                    },
                                },
                                required: ['success'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/auth/me': {
        get: {
            tags: ['Auth'],
            summary: 'Get current client',
            operationId: 'getCurrentClient',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            responses: {
                200: {
                    description: 'Current client',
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
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/auth/logout': {
        post: {
            tags: ['Auth'],
            summary: 'Logout client',
            operationId: 'logoutClient',
            security: [{ cookieAuth: [] }, { bearerAuth: [] }],
            responses: {
                200: {
                    description: 'Logged out',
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
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
    '/auth/password-reset/request': {
        post: {
            tags: ['Auth'],
            summary: 'Request client password reset',
            operationId: 'requestClientPasswordReset',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/PasswordResetRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Reset request accepted',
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
            },
        },
    },
    '/auth/password-reset/confirm': {
        post: {
            tags: ['Auth'],
            summary: 'Confirm client password reset',
            operationId: 'confirmClientPasswordReset',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/PasswordResetConfirmRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Password updated',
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
            },
        },
    },
};

module.exports = authPaths;
