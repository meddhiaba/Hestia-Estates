const {
    GOVERNORATES,
    AGENT_STATUSES,
    APPOINTMENT_STATUSES,
    PROPERTY_STATUSES,
    OFFER_TYPES,
    TRANSACTION_TYPES,
    PROPERTY_TYPES,
    MESSAGE_SENDER_TYPES,
} = require('./constants');

const schemas = {
    Pagination: {
        type: 'object',
        properties: {
            total: { type: 'integer', example: 42 },
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 10 },
            totalPages: { type: 'integer', example: 5 },
            hasNextPage: { type: 'boolean', example: true },
            hasPrevPage: { type: 'boolean', example: false },
        },
        required: ['total', 'page', 'limit', 'totalPages', 'hasNextPage', 'hasPrevPage'],
    },
    ValidationErrorItem: {
        type: 'object',
        properties: {
            field: { type: 'string', example: 'email' },
            message: { type: 'string', example: "L'email est requis" },
            value: { type: 'string', nullable: true, example: '' },
        },
        required: ['field', 'message'],
    },
    ErrorResponse: {
        type: 'object',
        properties: {
            success: { type: 'boolean', example: false },
            status: { type: 'integer', example: 400 },
            message: { type: 'string', example: 'Erreurs de validation' },
            errors: {
                type: 'array',
                items: { $ref: '#/components/schemas/ValidationErrorItem' },
            },
            stack: {
                type: 'string',
                description: 'Présent uniquement en NODE_ENV=development',
            },
        },
        required: ['success', 'status', 'message'],
    },

    // ==================== AGENT ====================

    AgentCounts: {
        type: 'object',
        properties: {
            properties: { type: 'integer', example: 12 },
            appointments: { type: 'integer', example: 4 },
        },
        required: ['properties', 'appointments'],
    },
    AgentPropertySummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            status: { type: 'string', enum: PROPERTY_STATUSES },
            price: { type: 'string', example: '350000.00' },
        },
        required: ['id', 'title', 'status', 'price'],
    },
    Agent: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string', nullable: true },
            google_calendar_id: { type: 'string', nullable: true },
            working_days: {
                type: 'array',
                items: { type: 'integer', minimum: 0, maximum: 6 },
                example: [1, 2, 3, 4, 5],
            },
            working_hours_start: {
                type: 'string',
                format: 'date-time',
                nullable: true,
                example: '1970-01-01T08:00:00.000Z',
            },
            working_hours_end: {
                type: 'string',
                format: 'date-time',
                nullable: true,
                example: '1970-01-01T18:00:00.000Z',
            },
            timezone: { type: 'string', nullable: true, example: 'Africa/Tunis' },
            status: { type: 'string', enum: AGENT_STATUSES },
        },
        required: ['id', 'first_name', 'last_name', 'email', 'working_days', 'status'],
    },
    AgentWithCounts: {
        allOf: [
            { $ref: '#/components/schemas/Agent' },
            {
                type: 'object',
                properties: {
                    _count: { $ref: '#/components/schemas/AgentCounts' },
                },
            },
        ],
    },
    AgentDetail: {
        allOf: [
            { $ref: '#/components/schemas/AgentWithCounts' },
            {
                type: 'object',
                properties: {
                    properties: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/AgentPropertySummary' },
                    },
                },
            },
        ],
    },

    // ==================== PROPERTY ====================

    PropertyAgentSummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string', nullable: true },
        },
        required: ['id', 'first_name', 'last_name'],
    },
    LocationCoords: {
        type: 'object',
        properties: {
            lat: { type: 'number', example: 36.8065 },
            lng: { type: 'number', example: 10.1815 },
        },
        required: ['lat', 'lng'],
    },
    MediaItem: {
        type: 'object',
        properties: {
            url: { type: 'string', example: '/images/property-1.jpg' },
            type: { type: 'string', example: 'image' },
            alt: { type: 'string', nullable: true, example: 'Facade' },
        },
        required: ['url'],
    },
    Property: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            offer_type: { type: 'string', enum: OFFER_TYPES },
            transaction_type: { type: 'string', enum: TRANSACTION_TYPES },
            type: { type: 'string', enum: PROPERTY_TYPES },
            price: { type: 'string', example: '850000.00' },
            address: { type: 'string', nullable: true },
            location_coords: {
                allOf: [{ $ref: '#/components/schemas/LocationCoords' }],
                nullable: true,
            },
            media: {
                type: 'array',
                items: { $ref: '#/components/schemas/MediaItem' },
                nullable: true,
            },
            features: {
                type: 'object',
                nullable: true,
                additionalProperties: true,
            },
            status: { type: 'string', enum: PROPERTY_STATUSES },
            gouvernorats: { type: 'string', enum: GOVERNORATES, nullable: true },
            bathrooms: { type: 'integer', nullable: true, example: 2 },
            number_floors: { type: 'integer', nullable: true, example: 1 },
            surface: { type: 'string', nullable: true, example: '120.00' },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            agent_id: { type: 'string', format: 'uuid' },
            agent: { $ref: '#/components/schemas/PropertyAgentSummary' },
        },
        required: [
            'id',
            'title',
            'offer_type',
            'transaction_type',
            'type',
            'price',
            'status',
            'created_at',
            'updated_at',
            'agent_id',
        ],
    },
    // ==================== CLIENT ====================

    ClientCounts: {
        type: 'object',
        properties: {
            appointments: { type: 'integer', example: 3 },
            conversations: { type: 'integer', example: 1 },
        },
        required: ['appointments', 'conversations'],
    },
    Client: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            telegram_id: { type: 'string', nullable: true, example: '1000000001' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            phone: { type: 'string', nullable: true },
            email: { type: 'string', format: 'email', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            _count: { $ref: '#/components/schemas/ClientCounts' },
        },
        required: ['id', 'first_name', 'last_name', 'created_at'],
    },

    // ==================== APPOINTMENT ====================

    AppointmentAgentSummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email', nullable: true },
            phone: { type: 'string', nullable: true },
        },
        required: ['id', 'first_name', 'last_name'],
    },
    AppointmentClientSummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email', nullable: true },
            phone: { type: 'string', nullable: true },
        },
        required: ['id', 'first_name', 'last_name'],
    },
    AppointmentPropertySummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            address: { type: 'string', nullable: true },
            price: { type: 'string', nullable: true, example: '300000.00' },
            status: { type: 'string', enum: PROPERTY_STATUSES, nullable: true },
        },
        required: ['id', 'title'],
    },
    Appointment: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            start_time: { type: 'string', format: 'date-time' },
            end_time: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: APPOINTMENT_STATUSES },
            google_event_id: { type: 'string', nullable: true },
            reminder_sent_24h: { type: 'boolean', example: false },
            reminder_sent_12h: { type: 'boolean', example: false },
            notes: { type: 'string', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            agent_id: { type: 'string', format: 'uuid' },
            client_id: { type: 'string', format: 'uuid' },
            property_id: { type: 'string', format: 'uuid' },
            agent: { $ref: '#/components/schemas/AppointmentAgentSummary' },
            client: { $ref: '#/components/schemas/AppointmentClientSummary' },
            property: { $ref: '#/components/schemas/AppointmentPropertySummary' },
        },
        required: [
            'id',
            'start_time',
            'end_time',
            'status',
            'created_at',
            'agent_id',
            'client_id',
            'property_id',
        ],
    },

    // ==================== CONVERSATION / MESSAGE ====================

    ConversationClientSummary: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            telegram_id: { type: 'string', nullable: true },
        },
        required: ['id', 'first_name', 'last_name'],
    },
    Message: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            sender_type: { type: 'string', enum: MESSAGE_SENDER_TYPES },
            content: { type: 'string' },
            is_read: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
            conversation_id: { type: 'string', format: 'uuid' },
        },
        required: ['id', 'sender_type', 'content', 'is_read', 'created_at', 'conversation_id'],
    },
    ConversationCounts: {
        type: 'object',
        properties: {
            messages: { type: 'integer', example: 4 },
        },
        required: ['messages'],
    },
    Conversation: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            workflow_state: {
                type: 'object',
                nullable: true,
                additionalProperties: true,
            },
            context: {
                type: 'object',
                nullable: true,
                additionalProperties: true,
            },
            last_interaction_at: { type: 'string', format: 'date-time' },
            client_id: { type: 'string', format: 'uuid' },
            client: { $ref: '#/components/schemas/ConversationClientSummary' },
            messages: { type: 'array', items: { $ref: '#/components/schemas/Message' } },
            _count: { $ref: '#/components/schemas/ConversationCounts' },
        },
        required: ['id', 'last_interaction_at', 'client_id'],
    },

    // ==================== REQUESTS ====================
    CreateAgentRequest: {
        type: 'object',
        properties: {
            first_name: { type: 'string', example: 'Mohamed' },
            last_name: { type: 'string', example: 'Ben Ali' },
            email: { type: 'string', format: 'email', example: 'mohamed.benali@gmail.com' },
            phone: { type: 'string', example: '+21698123456' },
            google_calendar_id: { type: 'string', nullable: true },
            working_days: {
                type: 'array',
                items: { type: 'integer', minimum: 0, maximum: 6 },
                example: [1, 2, 3, 4, 5],
            },
            working_hours_start: { type: 'string', example: '08:00' },
            working_hours_end: { type: 'string', example: '18:00' },
            timezone: { type: 'string', example: 'Africa/Tunis' },
            status: { type: 'string', enum: AGENT_STATUSES, example: 'ACTIVE' },
        },
        required: ['first_name', 'last_name', 'email', 'working_days'],
    },
    UpdateAgentRequest: {
        type: 'object',
        properties: {
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string' },
            google_calendar_id: { type: 'string', nullable: true },
            working_days: {
                type: 'array',
                items: { type: 'integer', minimum: 0, maximum: 6 },
            },
            working_hours_start: { type: 'string', example: '08:00' },
            working_hours_end: { type: 'string', example: '18:00' },
            timezone: { type: 'string' },
            status: { type: 'string', enum: AGENT_STATUSES },
        },
    },
    CreateClientRequest: {
        type: 'object',
        properties: {
            telegram_id: { type: 'string', nullable: true, example: '1000000001' },
            first_name: { type: 'string', example: 'Amine' },
            last_name: { type: 'string', example: 'Kacem' },
            phone: { type: 'string', nullable: true, example: '+21620101010' },
            email: { type: 'string', format: 'email', nullable: true, example: 'amine.kacem@example.com' },
        },
        required: ['first_name', 'last_name'],
    },
    UpdateClientRequest: {
        type: 'object',
        properties: {
            telegram_id: { type: 'string', nullable: true },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            phone: { type: 'string', nullable: true },
            email: { type: 'string', format: 'email', nullable: true },
        },
    },

    // ==================== AUTH (CLIENT JWT) ====================

    ClientRegisterRequest: {
        type: 'object',
        description: "Client registration. 'email' and 'phone' are required. Telegram ID is linked later via bot flow.",
        properties: {
            first_name: { type: 'string', example: 'Amine' },
            last_name: { type: 'string', example: 'Kacem' },
            email: { type: 'string', format: 'email', example: 'amine.kacem@example.com' },
            phone: { type: 'string', example: '+21620101010' },
            password: { type: 'string', format: 'password', example: 'Client123!' },
            recaptchaToken: { type: 'string', nullable: true, description: "reCAPTCHA token (v2 checkbox).", example: '03AFcWeA...' },
        },
        required: ['first_name', 'last_name', 'email', 'phone', 'password'],
    },
    ClientLoginRequest: {
        type: 'object',
        description: "Client login. Provide 'email' or 'telegram_id'.",
        properties: {
            email: { type: 'string', format: 'email', nullable: true, example: 'amine.kacem@example.com' },
            telegram_id: { type: 'string', nullable: true, example: '1000000001' },
            password: { type: 'string', format: 'password', example: 'Client123!' },
            recaptchaToken: { type: 'string', nullable: true, description: "reCAPTCHA token (v2 checkbox).", example: '03AFcWeA...' },
        },
        required: ['password'],
    },
    ClientGoogleLoginRequest: {
        type: 'object',
        description: "Client login using Google ID token. If phone is missing, provide 'phone' then 'verification_code'.",
        properties: {
            id_token: { type: 'string', description: 'Google Identity Services ID token (JWT).' },
            phone: { type: 'string', nullable: true, example: '+21620101010' },
            verification_code: { type: 'string', nullable: true, example: '123456' },
        },
        required: ['id_token'],
    },
    ClientResendCodeRequest: {
        type: 'object',
        description: 'Resend email verification challenge for REGISTER, LOGIN, or GOOGLE flows.',
        properties: {
            flow: { type: 'string', enum: ['REGISTER', 'LOGIN', 'GOOGLE'], example: 'LOGIN' },
            first_name: { type: 'string', nullable: true, example: 'Amine' },
            last_name: { type: 'string', nullable: true, example: 'Kacem' },
            email: { type: 'string', format: 'email', nullable: true, example: 'amine.kacem@example.com' },
            phone: { type: 'string', nullable: true, example: '+21620101010' },
            telegram_id: { type: 'string', nullable: true, example: '1000000001' },
            password: { type: 'string', format: 'password', nullable: true, example: 'Client123!' },
            id_token: { type: 'string', nullable: true, description: 'Required when flow is GOOGLE.' },
            recaptchaToken: { type: 'string', nullable: true, description: 'Required when reCAPTCHA is enabled and flow is not GOOGLE.' },
        },
        required: ['flow'],
    },
    PasswordResetRequest: {
        type: 'object',
        properties: {
            email: { type: 'string', format: 'email', example: 'amine.kacem@example.com' },
            recaptchaToken: {
                type: 'string',
                nullable: true,
                description: 'reCAPTCHA token when protection is enabled.',
                example: '03AFcWeA...',
            },
        },
        required: ['email'],
    },
    PasswordResetConfirmRequest: {
        type: 'object',
        properties: {
            token: { type: 'string', example: '8f6eb8e1f3f34af...' },
            new_password: { type: 'string', format: 'password', example: 'NewStrongPass123!' },
        },
        required: ['token', 'new_password'],
    },
    ClientAuthResult: {
        type: 'object',
        properties: {
            client: { $ref: '#/components/schemas/Client' },
            access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
            token_type: { type: 'string', example: 'Bearer' },
            expires_in: { type: 'string', example: '7d' },
        },
        required: ['client', 'access_token', 'token_type', 'expires_in'],
    },
    ClientAuthCookieResult: {
        type: 'object',
        description: 'JWT is set in an HttpOnly cookie (access_token) and is not returned in the response body.',
        properties: {
            client: { $ref: '#/components/schemas/Client' },
            token_type: { type: 'string', example: 'Cookie' },
            expires_in: { type: 'string', example: '7d' },
        },
        required: ['client', 'token_type', 'expires_in'],
    },

    // ==================== REVIEWS / RATINGS ====================

    ReviewSummary: {
        type: 'object',
        properties: {
            average: { type: 'number', example: 4.5 },
            count: { type: 'integer', example: 12 },
        },
        required: ['average', 'count'],
    },
    UpsertReviewRequest: {
        type: 'object',
        properties: {
            score: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
            comment: { type: 'string', nullable: true, example: 'Great experience' },
            appointment_id: { type: 'string', format: 'uuid', nullable: true },
        },
        required: ['score'],
    },
    AgentReview: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            score: { type: 'integer', minimum: 1, maximum: 5 },
            comment: { type: 'string', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            client_id: { type: 'string', format: 'uuid' },
            agent_id: { type: 'string', format: 'uuid' },
            appointment_id: { type: 'string', format: 'uuid', nullable: true },
        },
        required: ['id', 'score', 'created_at', 'updated_at', 'client_id', 'agent_id'],
    },
    PropertyReview: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            score: { type: 'integer', minimum: 1, maximum: 5 },
            comment: { type: 'string', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            client_id: { type: 'string', format: 'uuid' },
            property_id: { type: 'string', format: 'uuid' },
            appointment_id: { type: 'string', format: 'uuid', nullable: true },
        },
        required: ['id', 'score', 'created_at', 'updated_at', 'client_id', 'property_id'],
    },
    AgentReviewNullable: {
        oneOf: [{ $ref: '#/components/schemas/AgentReview' }, { type: 'null' }],
    },
    PropertyReviewNullable: {
        oneOf: [{ $ref: '#/components/schemas/PropertyReview' }, { type: 'null' }],
    },
    CreatePropertyRequest: {
        type: 'object',
        properties: {
            title: { type: 'string', example: 'Villa moderne a La Marsa' },
            description: { type: 'string', nullable: true },
            offer_type: { type: 'string', enum: OFFER_TYPES, example: 'ACTIVE' },
            transaction_type: { type: 'string', enum: TRANSACTION_TYPES, example: 'SALE' },
            type: { type: 'string', enum: PROPERTY_TYPES, example: 'VILLA' },
            price: { type: 'string', example: '850000.00' },
            address: { type: 'string', nullable: true },
            location_coords: { $ref: '#/components/schemas/LocationCoords' },
            media: { type: 'array', items: { $ref: '#/components/schemas/MediaItem' } },
            features: {
                type: 'object',
                nullable: true,
                additionalProperties: true,
            },
            status: { type: 'string', enum: PROPERTY_STATUSES, example: 'AVAILABLE' },
            gouvernorats: { type: 'string', enum: GOVERNORATES, nullable: true, example: 'TUNIS' },
            bathrooms: { type: 'integer', nullable: true, example: 3 },
            number_floors: { type: 'integer', nullable: true, example: 2 },
            surface: { type: 'string', nullable: true, example: '350.00' },
            agent_id: { type: 'string', format: 'uuid' },
        },
        required: ['title', 'offer_type', 'transaction_type', 'type', 'price', 'agent_id'],
    },
    UpdatePropertyRequest: {
        type: 'object',
        properties: {
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            offer_type: { type: 'string', enum: OFFER_TYPES },
            transaction_type: { type: 'string', enum: TRANSACTION_TYPES },
            type: { type: 'string', enum: PROPERTY_TYPES },
            price: { type: 'string' },
            address: { type: 'string', nullable: true },
            location_coords: { $ref: '#/components/schemas/LocationCoords' },
            media: { type: 'array', items: { $ref: '#/components/schemas/MediaItem' } },
            features: {
                type: 'object',
                nullable: true,
                additionalProperties: true,
            },
            status: { type: 'string', enum: PROPERTY_STATUSES },
            gouvernorats: { type: 'string', enum: GOVERNORATES, nullable: true },
            bathrooms: { type: 'integer', nullable: true },
            number_floors: { type: 'integer', nullable: true },
            surface: { type: 'string', nullable: true },
            agent_id: { type: 'string', format: 'uuid' },
        },
    },
    CreateAppointmentRequest: {
        type: 'object',
        properties: {
            start_time: { type: 'string', format: 'date-time', example: '2026-02-13T10:00:00.000Z' },
            end_time: { type: 'string', format: 'date-time', example: '2026-02-13T11:00:00.000Z' },
            status: { type: 'string', enum: APPOINTMENT_STATUSES, example: 'SCHEDULED' },
            google_event_id: { type: 'string', nullable: true },
            notes: { type: 'string', nullable: true },
            agent_id: { type: 'string', format: 'uuid' },
            client_id: { type: 'string', format: 'uuid' },
            property_id: { type: 'string', format: 'uuid' },
        },
        required: ['start_time', 'end_time', 'agent_id', 'property_id'],
    },
    UpdateAppointmentRequest: {
        type: 'object',
        properties: {
            start_time: { type: 'string', format: 'date-time' },
            end_time: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: APPOINTMENT_STATUSES },
            google_event_id: { type: 'string', nullable: true },
            notes: { type: 'string', nullable: true },
            agent_id: { type: 'string', format: 'uuid' },
            client_id: { type: 'string', format: 'uuid' },
            property_id: { type: 'string', format: 'uuid' },
        },
    },
    CreateConversationRequest: {
        type: 'object',
        properties: {
            client_id: { type: 'string', format: 'uuid' },
            workflow_state: { type: 'object', nullable: true, additionalProperties: true },
            context: { type: 'object', nullable: true, additionalProperties: true },
        },
    },
    UpdateConversationRequest: {
        type: 'object',
        properties: {
            workflow_state: { type: 'object', nullable: true, additionalProperties: true },
            context: { type: 'object', nullable: true, additionalProperties: true },
        },
    },
    AddMessageRequest: {
        type: 'object',
        properties: {
            sender_type: { type: 'string', enum: MESSAGE_SENDER_TYPES, example: 'CLIENT' },
            content: { type: 'string', example: 'Hi, I am looking for an apartment in Tunis' },
        },
        required: ['sender_type', 'content'],
    },
    RecommendationChatHistoryItem: {
        type: 'object',
        properties: {
            role: { type: 'string', enum: ['user', 'assistant'], example: 'user' },
            content: { type: 'string', example: 'I am married and have 3 kids.' },
        },
        required: ['role', 'content'],
    },
    RecommendationChatRequest: {
        type: 'object',
        properties: {
            message: { type: 'string', example: 'I am married and have 3 kids with budget 1000 DT in Tunis for rent.' },
            history: {
                type: 'array',
                items: { $ref: '#/components/schemas/RecommendationChatHistoryItem' },
            },
            session_id: { type: 'string', nullable: true, example: 'guest-session-123' },
            locale: { type: 'string', enum: ['en', 'fr', 'ar'], nullable: true, example: 'en' },
        },
        required: ['message'],
    },
    RecommendationItem: {
        type: 'object',
        properties: {
            property_id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            price: { type: 'string', example: '1000.00' },
            url: { type: 'string', example: '/properties/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
            match_score: { type: 'number', example: 12.5 },
            why: { type: 'string', example: 'Within your stated budget | Located in your preferred governorate' },
            address: { type: 'string', nullable: true },
            transaction_type: { type: 'string', enum: TRANSACTION_TYPES },
            type: { type: 'string', enum: PROPERTY_TYPES },
            gouvernorats: { type: 'string', enum: GOVERNORATES, nullable: true },
        },
        required: ['property_id', 'title', 'price', 'url', 'match_score', 'why'],
    },
    RecommendationClarificationResponse: {
        type: 'object',
        properties: {
            mode: { type: 'string', enum: ['clarification'] },
            question: { type: 'string' },
            missing_fields: {
                type: 'array',
                items: { type: 'string', enum: ['transaction_type', 'max_budget', 'gouvernorate'] },
            },
            detected_profile: {
                type: 'object',
                additionalProperties: true,
            },
        },
        required: ['mode', 'question', 'missing_fields', 'detected_profile'],
    },
    RecommendationResultsResponse: {
        type: 'object',
        properties: {
            mode: { type: 'string', enum: ['recommendations'] },
            reply: { type: 'string' },
            filters_used: {
                type: 'object',
                additionalProperties: true,
            },
            items: {
                type: 'array',
                items: { $ref: '#/components/schemas/RecommendationItem' },
            },
        },
        required: ['mode', 'reply', 'filters_used', 'items'],
    },
    RecommendationChatResponse: {
        oneOf: [
            { $ref: '#/components/schemas/RecommendationClarificationResponse' },
            { $ref: '#/components/schemas/RecommendationResultsResponse' },
        ],
    },
};

module.exports = schemas;
