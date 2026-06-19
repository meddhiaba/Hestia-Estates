process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const express = require('express');
const request = require('supertest');
const swaggerUi = require('swagger-ui-express');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');

const prisma = require('../src/config/prisma');
const routes = require('../src/routes');
const swaggerSpec = require('../src/docs/swagger');
const appointmentService = require('../src/services/appointment.service');
const conversationService = require('../src/services/conversation.service');
const emailVerificationService = require('../src/services/emailVerification.service');
const { errorHandler } = require('../src/middlewares/errorHandler');

function createTestApp() {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());

    app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));

    app.use('/api', routes);
    app.use(errorHandler);

    return app;
}

describe('API smoke tests', { concurrency: 1 }, () => {
    it('Swagger spec loads and includes bearerAuth + /auth paths', () => {
        assert.equal(swaggerSpec.openapi, '3.0.3');
        assert.ok(swaggerSpec.components?.securitySchemes?.bearerAuth);

        assert.ok(swaggerSpec.paths?.['/auth/register']);
        assert.ok(swaggerSpec.paths?.['/auth/login']);
        assert.ok(swaggerSpec.paths?.['/auth/me']);
    });

    it('GET /api-docs.json returns OpenAPI JSON', async () => {
        const app = createTestApp();
        const res = await request(app).get('/api-docs.json');

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.openapi, '3.0.3');
        assert.ok(res.body.paths);
    });

    it('GET /api-docs returns Swagger UI HTML', async () => {
        const app = createTestApp();
        const res = await request(app).get('/api-docs/');

        assert.equal(res.statusCode, 200);
        assert.match(res.headers['content-type'] || '', /text\/html/);
    });

    it('GET /api/health works', async () => {
        const app = createTestApp();
        const res = await request(app).get('/api/health');

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
    });

    it('Validator rejects invalid login payload (400 + errors)', async () => {
        const app = createTestApp();
        const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email', password: '', recaptchaToken: 'dev-bypass' });
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
        assert.equal(res.body.status, 400);
        assert.ok(Array.isArray(res.body.errors));
        assert.ok(res.body.errors.some((e) => e.field === 'password'));
    });

    it('Protected routes reject missing JWT (401)', async () => {
        const app = createTestApp();

        const [appointments, conversations, me] = await Promise.all([
            request(app).get('/api/appointments'),
            request(app).get('/api/conversations'),
            request(app).get('/api/auth/me'),
        ]);

        assert.equal(appointments.statusCode, 401);
        assert.equal(conversations.statusCode, 401);
        assert.equal(me.statusCode, 401);
    });

    it('Login issues JWT, /auth/me works, and protected routes accept JWT', async () => {
        const app = createTestApp();
        const agent = request.agent(app);

        const clientId = '11111111-1111-1111-1111-111111111111';
        const email = 'client@test.local';
        const password = 'Client123!';
        const passwordHash = await bcrypt.hash(password, 12);

        const originalClientFindUnique = prisma.client.findUnique;
        const originalAppointmentList = appointmentService.list;
        const originalConversationList = conversationService.list;
        const originalIssueCode = emailVerificationService.issueCode;
        const originalVerifyCode = emailVerificationService.verifyCode;
        prisma.client.findUnique = async ({ where }) => {
            if (where?.email) {
                return {
                    id: clientId,
                    email,
                    password_hash: passwordHash,
                };
            }

            if (where?.telegram_id) {
                return null;
            }

            if (where?.id === clientId) {
                return {
                    id: clientId,
                    telegram_id: null,
                    first_name: 'Test',
                    last_name: 'Client',
                    phone: null,
                    email,
                    created_at: new Date().toISOString(),
                };
            }

            return null;
        };

        appointmentService.list = async () => ({
            data: [],
            pagination: {
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false,
            },
        });

        conversationService.list = async () => ({
            data: [],
            pagination: {
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false,
            },
        });

        emailVerificationService.issueCode = async () => ({
            success: true,
            message: 'Verification code sent.',
            data: {
                verification_required: true,
                email: 'cl***@test.local',
                verification_code_debug: '123456',
            },
        });

        emailVerificationService.verifyCode = async () => ({
            ok: true,
            metadata: { client_id: clientId },
            email,
        });

        try {
            const loginStartRes = await agent.post('/api/auth/login').send({ email, password, recaptchaToken: 'dev-bypass' });
            assert.equal(loginStartRes.statusCode, 200);
            assert.equal(loginStartRes.body.success, true);
            assert.equal(loginStartRes.body?.data?.verification_required, true);
            assert.equal(loginStartRes.headers['set-cookie'], undefined);

            const loginVerifyRes = await agent.post('/api/auth/login').send({
                email,
                password,
                verification_code: '123456',
                recaptchaToken: 'dev-bypass',
            });
            assert.equal(loginVerifyRes.statusCode, 200);
            assert.equal(loginVerifyRes.body.success, true);
            assert.ok(Array.isArray(loginVerifyRes.headers['set-cookie']));
            assert.ok(loginVerifyRes.headers['set-cookie'].some((c) => c.startsWith('access_token=')));

            const meRes = await agent.get('/api/auth/me');
            assert.equal(meRes.statusCode, 200);
            assert.equal(meRes.body.success, true);
            assert.equal(meRes.body.data.id, clientId);

            const apptRes = await agent.get('/api/appointments');
            assert.equal(apptRes.statusCode, 200);
            assert.equal(apptRes.body.success, true);

            const convRes = await agent.get('/api/conversations');
            assert.equal(convRes.statusCode, 200);
            assert.equal(convRes.body.success, true);
        } finally {
            prisma.client.findUnique = originalClientFindUnique;
            appointmentService.list = originalAppointmentList;
            conversationService.list = originalConversationList;
            emailVerificationService.issueCode = originalIssueCode;
            emailVerificationService.verifyCode = originalVerifyCode;
        }
    });

    it('Ownership checks return 403 when client_id mismatch', async () => {
        const app = createTestApp();

        const clientId = '22222222-2222-4222-8222-222222222222';
        const otherClientId = '33333333-3333-4333-8333-333333333333';

        const originalClientFindUnique = prisma.client.findUnique;
        const originalAppointmentGetById = appointmentService.getById;

        prisma.client.findUnique = async ({ where }) => {
            if (where?.id === clientId) {
                return {
                    id: clientId,
                    telegram_id: null,
                    first_name: 'Test',
                    last_name: 'Client',
                    phone: null,
                    email: 'owner@test.local',
                    created_at: new Date().toISOString(),
                };
            }
            return null;
        };

        appointmentService.getById = async () => ({
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            client_id: otherClientId,
        });

        const jwt = require('jsonwebtoken');
        const token = jwt.sign({ role: 'CLIENT' }, process.env.JWT_SECRET, { subject: clientId, expiresIn: '1h' });

        try {
            const res = await request(app)
                .get('/api/appointments/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
                .set('Authorization', `Bearer ${token}`);

            assert.equal(res.statusCode, 403);
        } finally {
            prisma.client.findUnique = originalClientFindUnique;
            appointmentService.getById = originalAppointmentGetById;
        }
    });
});
