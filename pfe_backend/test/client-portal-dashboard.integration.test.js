process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const express = require('express');
const request = require('supertest');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

const routes = require('../src/routes');
const prisma = require('../src/config/prisma');
const { errorHandler } = require('../src/middlewares/errorHandler');

function createTestApp() {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api', routes);
    app.use(errorHandler);
    return app;
}

describe('Client portal dashboard integration', { concurrency: 1 }, () => {
    it('shows the booked property appointment in the client dashboard response', async () => {
        const app = createTestApp();

        const clientId = '99999999-1111-4111-8111-111111111111';
        const propertyId = '77777777-2222-4222-8222-222222222222';
        const appointmentId = '55555555-3333-4333-8333-333333333333';
        const updatedTitle = 'Admin Updated Garden Villa';
        const token = jwt.sign({ role: 'CLIENT' }, process.env.JWT_SECRET, {
            subject: clientId,
            expiresIn: '1h',
        });

        const hydratedClient = {
            id: clientId,
            telegram_id: null,
            first_name: 'Sana',
            last_name: 'Client',
            phone: '+21612345678',
            email: 'sana@test.local',
            profile_photo_url: null,
            created_at: '2026-06-14T09:00:00.000Z',
        };

        const updatedProperty = {
            id: propertyId,
            title: updatedTitle,
            description: 'Updated by admin before AI recommendation and booking.',
            transaction_type: 'RENT',
            type: 'VILLA',
            price: '1750.00',
            address: 'Ennasr 2, Ariana',
            gouvernorats: 'ARIANA',
            bathrooms: 3,
            number_floors: 2,
            surface: '220',
            status: 'AVAILABLE',
            created_at: '2026-06-14T10:00:00.000Z',
            agent: {
                id: 'agent-portal-1',
                first_name: 'Amine',
                last_name: 'Agent',
                email: 'amine.agent@test.local',
                phone: '+21698765432',
                google_calendar_id: 'amine.agent@test.local',
            },
            media_items: [],
        };

        const dashboardAppointment = {
            id: appointmentId,
            start_time: '2026-06-20T14:00:00.000Z',
            end_time: '2026-06-20T15:00:00.000Z',
            status: 'CONFIRMED',
            notes: null,
            client_id: clientId,
            property_id: propertyId,
            agent_id: updatedProperty.agent.id,
            agent: {
                id: updatedProperty.agent.id,
                first_name: updatedProperty.agent.first_name,
                last_name: updatedProperty.agent.last_name,
            },
            property: updatedProperty,
        };

        const recommendationAppointment = {
            property_id: propertyId,
            property: {
                id: propertyId,
                transaction_type: updatedProperty.transaction_type,
                type: updatedProperty.type,
                gouvernorats: updatedProperty.gouvernorats,
                price: updatedProperty.price,
            },
        };

        const originalClientFindUnique = prisma.client.findUnique;
        const originalFavoriteFindMany = prisma.clientFavoriteProperty.findMany;
        const originalAppointmentFindMany = prisma.appointment.findMany;
        const originalSearchEventFindMany = prisma.clientSearchEvent.findMany;
        const originalPropertyFindMany = prisma.property.findMany;

        prisma.client.findUnique = async ({ where }) => {
            if (where?.id === clientId) {
                return hydratedClient;
            }
            return null;
        };

        prisma.clientFavoriteProperty.findMany = async () => [];
        prisma.clientSearchEvent.findMany = async () => [];
        prisma.property.findMany = async () => [];

        prisma.appointment.findMany = async ({ where, include, select }) => {
            assert.equal(where?.client_id, clientId);

            if (include) {
                return [dashboardAppointment];
            }

            if (select) {
                return [recommendationAppointment];
            }

            return [];
        };

        try {
            const res = await request(app)
                .get('/api/client-portal/dashboard?limit=8')
                .set('Authorization', `Bearer ${token}`);

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.profile.id, clientId);
            assert.equal(res.body.data.stats.appointments_count, 1);
            assert.equal(res.body.data.stats.appointment_properties_count, 1);
            assert.equal(res.body.data.appointments.length, 1);
            assert.equal(res.body.data.appointments[0].id, appointmentId);
            assert.equal(res.body.data.appointments[0].status, 'CONFIRMED');
            assert.equal(res.body.data.appointments[0].property.id, propertyId);
            assert.equal(res.body.data.appointments[0].property.title, updatedTitle);
            assert.equal(res.body.data.appointment_properties.length, 1);
            assert.equal(res.body.data.appointment_properties[0].title, updatedTitle);
        } finally {
            prisma.client.findUnique = originalClientFindUnique;
            prisma.clientFavoriteProperty.findMany = originalFavoriteFindMany;
            prisma.appointment.findMany = originalAppointmentFindMany;
            prisma.clientSearchEvent.findMany = originalSearchEventFindMany;
            prisma.property.findMany = originalPropertyFindMany;
        }
    });
});
