process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.LOCAL_LLM_ENABLED = 'false';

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

function buildProperty(id, overrides = {}) {
    return {
        id,
        title: `Property ${id}`,
        description: 'Nice property',
        transaction_type: 'RENT',
        type: 'APARTMENT',
        price: '1000.00',
        address: 'Tunis',
        gouvernorats: 'TUNIS',
        bathrooms: 2,
        surface: '110',
        status: 'AVAILABLE',
        created_at: '2026-04-01T00:00:00.000Z',
        agent: {
            id: 'agent-1',
            first_name: 'A',
            last_name: 'B',
        },
        media_items: [],
        ...overrides,
    };
}

describe('Recommendations API integration', { concurrency: 1 }, () => {
    it('returns multiple recommendation links for guests', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;

        prisma.property.findMany = async () => ([
            buildProperty('p1', { type: 'HOUSE', gouvernorats: 'ARIANA' }),
            buildProperty('p2', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '980.00' }),
            buildProperty('p3', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1020.00' }),
            buildProperty('p4', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1050.00' }),
            buildProperty('p5', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '990.00' }),
            buildProperty('p6', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1030.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({ message: 'i wanna rent a house for a maried couple with 2 kids in ariana with 1000 budget' });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length > 1);
            assert.ok(res.body.data.items.length <= 5);
            assert.ok(res.body.data.items.every((item) => String(item.url || '').startsWith('/properties/')));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('uses household size to infer bedroom needs and prefers suitable homes', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('fam1', {
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1450.00',
                surface: '130',
                bathrooms: 2,
                features: { bedrooms: 2 },
            }),
            buildProperty('fam2', {
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1450.00',
                surface: '130',
                bathrooms: 2,
                features: { bedrooms: 3 },
            }),
            buildProperty('fam3', {
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1450.00',
                surface: '130',
                bathrooms: 2,
                features: { bedrooms: 4 },
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i am married with 3 kids, i want to rent a house in ariana and my max budget is 1500',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, 1500);
            assert.equal(res.body.data.filters_used.budget_band, 'medium');
            assert.equal(res.body.data.filters_used.family.household_size, 5);
            assert.equal(res.body.data.filters_used.family.required_bedrooms_min, 2);
            assert.equal(res.body.data.filters_used.family.required_bedrooms_target, 3);
            assert.equal(res.body.data.filters_used.family.required_bathrooms_target, 2);
            assert.ok(['fam2', 'fam3'].includes(res.body.data.items[0].property_id));
            assert.notEqual(res.body.data.items[0].property_id, 'fam1');
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('combines multiple governorates and multiple budgets from one message', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('mg1', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '980.00' }),
            buildProperty('mg2', { type: 'HOUSE', gouvernorats: 'TUNIS', price: '1200.00' }),
            buildProperty('mg3', { type: 'HOUSE', gouvernorats: 'SOUSSE', price: '1600.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'rent house in ariana tunis budget 900 1200 1500',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.deepEqual(res.body.data.filters_used.gouvernorates, ['ARIANA', 'TUNIS']);
            assert.equal(res.body.data.filters_used.min_budget, 900);
            assert.equal(res.body.data.filters_used.max_budget, 1500);
            assert.deepEqual(res.body.data.filters_used.budget_candidates, [900, 1200, 1500]);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 2);
            assert.ok(res.body.data.items.some((item) => item.gouvernorats === 'ARIANA'));
            assert.ok(res.body.data.items.some((item) => item.gouvernorats === 'TUNIS'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('treats target budget as a ceiling and still keeps close options above budget', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('bw1', { type: 'HOUSE', gouvernorats: 'TUNIS', price: '850.00' }),
            buildProperty('bw2', { type: 'HOUSE', gouvernorats: 'TUNIS', price: '920.00' }),
            buildProperty('bw3', { type: 'HOUSE', gouvernorats: 'TUNIS', price: '1080.00' }),
            buildProperty('bw4', { type: 'HOUSE', gouvernorats: 'TUNIS', price: '1200.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'rent house in tunis budget 1000',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.max_budget, 1000);
            assert.equal(res.body.data.filters_used.budget_is_target, true);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => Number(item.price) <= 1100));
            assert.ok(res.body.data.items.some((item) => Number(item.price) <= 900));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('returns recommendations for rent in Ariana around 2000 when cheaper valid listings exist', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('arh1', { transaction_type: 'RENT', type: 'HOUSE', gouvernorats: 'ARIANA', price: '1200.00' }),
            buildProperty('arh2', { transaction_type: 'RENT', type: 'HOUSE', gouvernorats: 'ARIANA', price: '1650.00' }),
            buildProperty('arh3', { transaction_type: 'RENT', type: 'HOUSE', gouvernorats: 'ARIANA', price: '2050.00' }),
            buildProperty('arh4', { transaction_type: 'RENT', type: 'HOUSE', gouvernorats: 'ARIANA', price: '2400.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i wanna rent a house in ariana around 2000dt',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, 2000);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.some((item) => Number(item.price) <= 2000));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('surfaces the latest admin-updated property details even when the prompt mixes areas', async () => {
        const app = createTestApp();

        const updatedProperty = buildProperty('upd1', {
            title: 'Admin Updated Garden Villa',
            transaction_type: 'RENT',
            type: 'VILLA',
            gouvernorats: 'ARIANA',
            price: '1750.00',
            address: 'Ennasr 2, Ariana',
            description: 'Freshly updated villa with garden and family layout.',
            surface: '220',
            bathrooms: 3,
            features: { bedrooms: 4, garden: true },
        });

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            updatedProperty,
            buildProperty('upd2', {
                title: 'Tunis Backup Apartment',
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'TUNIS',
                price: '1300.00',
                address: 'Lac 2, Tunis',
            }),
            buildProperty('upd3', {
                title: 'Ariana Compact House',
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1650.00',
                address: 'Ariana Ville',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'I want to rent a villa for my family in Ariana around 1800, but Tunis can be a fallback if needed.',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.equal(res.body.data.items[0].property_id, updatedProperty.id);
            assert.equal(res.body.data.items[0].title, updatedProperty.title);
            assert.equal(Number(res.body.data.items[0].price), Number(updatedProperty.price));
            assert.equal(res.body.data.items[0].gouvernorats, updatedProperty.gouvernorats);
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('does not leak old budget into a new low-budget search turn', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('nb1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'NABEUL',
                price: '900.00',
            }),
            buildProperty('nb2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'NABEUL',
                price: '1050.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: "i'm single i want rent something in nabeul low budget",
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'i wanna buy a house in tunis budget 300k' },
                        { role: 'assistant', content: 'I found options in Tunis around your budget.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.ok(['recommendations', 'clarification'].includes(res.body.data.mode));

            if (res.body.data.mode === 'recommendations') {
                assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
                assert.equal(res.body.data.filters_used.gouvernorate, 'NABEUL');
                assert.equal(res.body.data.filters_used.low_budget_mode, true);
                assert.equal(res.body.data.filters_used.max_budget, null);
                assert.ok(Array.isArray(res.body.data.items));
                assert.ok(res.body.data.items.length >= 1);
            } else {
                assert.equal(res.body.data.detected_profile.transaction_type, 'RENT');
                assert.equal(res.body.data.detected_profile.gouvernorate, 'NABEUL');
                assert.equal(res.body.data.detected_profile.low_budget_mode, true);
                assert.equal(res.body.data.detected_profile.max_budget, null);
            }
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('applies expand-area follow-up when user answers yes after clarification', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('exp1', { type: 'HOUSE', gouvernorats: 'BEN_AROUS', price: '1100.00' }),
            buildProperty('exp2', { type: 'HOUSE', gouvernorats: 'MANOUBA', price: '1180.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'yes please and tell me which governorates',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'i wanna rent a house am a student and i wanna a low badget house please in ariana tunis' },
                        { role: 'assistant', content: 'I could not find strong matches in ARIANA, TUNIS. The lowest available option is about 1100 DT. Should I expand to nearby governorates?' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.low_budget_mode, true);
            assert.ok(res.body.data.filters_used.gouvernorates.includes('BEN_AROUS'));
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.some((item) => item.gouvernorats === 'BEN_AROUS' || item.gouvernorats === 'MANOUBA'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('understands arabic guest request and returns recommendations', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;

        prisma.property.findMany = async () => ([
            buildProperty('ar1', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1000.00' }),
            buildProperty('ar2', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1100.00' }),
            buildProperty('ar3', { type: 'APARTMENT', gouvernorats: 'ARIANA', price: '950.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: '\u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u062f\u0627\u0631 \u0641\u064a \u0627\u0631\u064a\u0627\u0646\u0629 \u0644\u0639\u0627\u0626\u0644\u0629 \u0641\u064a\u0647\u0627 2 \u0627\u0637\u0641\u0627\u0644 \u0648 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 1000 \u062f\u064a\u0646\u0627\u0631',
                    locale: 'ar',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, 1000);
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('handles noisy typo sale intent with location and budget correctly', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('ts1', {
                transaction_type: 'SALE',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '210000.00',
            }),
            buildProperty('ts2', {
                transaction_type: 'SALE',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '228000.00',
            }),
            buildProperty('ts3', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'TUNIS',
                price: '1200.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i wanaa by a hous in ariana budjet 230000',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'SALE');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, 230000);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => item.gouvernorats === 'ARIANA'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('handles mixed typo + rent + budget constraints', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('tr1', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'TUNIS',
                price: '1100.00',
            }),
            buildProperty('tr2', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'TUNIS',
                price: '1250.00',
            }),
            buildProperty('tr3', {
                transaction_type: 'SALE',
                type: 'HOUSE',
                gouvernorats: 'TUNIS',
                price: '190000.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i wanaa rent hous in tunis badget 1200',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'TUNIS');
            assert.equal(res.body.data.filters_used.max_budget, 1200);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => item.transaction_type === 'RENT'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('does not repeat budget clarification after numeric follow-up answer', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;

        prisma.property.findMany = async () => ([
            buildProperty('p1', { type: 'HOUSE', gouvernorats: 'ARIANA' }),
            buildProperty('p2', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '990.00' }),
            buildProperty('p3', { type: 'HOUSE', gouvernorats: 'ARIANA', price: '1040.00' }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: '1000',
                    locale: 'fr',
                    history: [
                        { role: 'user', content: 'i wanna rent a house for a maried couple with 2 kids in ariana' },
                        { role: 'assistant', content: 'Avant de recommander les meilleurs biens, merci de preciser: votre budget maximum en DT.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => String(item.url || '').startsWith('/properties/')));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('asks to relax constraints instead of returning unrealistic out-of-budget mismatch', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('p1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'MONASTIR',
                price: '1100.00',
            }),
            buildProperty('p2', {
                transaction_type: 'SALE',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '520000.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: '200',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'i am a single studiant i wanna rent a hous with the low budget possible in ariana' },
                        { role: 'assistant', content: 'Before I recommend the best properties, please confirm: your maximum budget in DT.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.ok(Array.isArray(res.body.data.missing_fields));
            assert.equal(res.body.data.missing_fields.length, 0);
            assert.ok(String(res.body.data.question || '').toLowerCase().includes('expand'));
            assert.ok(String(res.body.data.question || '').includes('1100'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('keeps location and max budget as hard constraints on budget follow-up turns', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('r1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'BEN_AROUS',
                price: '1450.00',
            }),
            buildProperty('r2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'MONASTIR',
                price: '1100.00',
            }),
            buildProperty('r3', {
                transaction_type: 'RENT',
                type: 'COMMERCIAL',
                gouvernorats: 'SOUSSE',
                price: '2600.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'under 500dt',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'i am a student i wanna to rent a house in ariana with the lowest badget possible' },
                        { role: 'assistant', content: 'Before I recommend the best properties, please confirm: maximum budget in DT.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.ok(String(res.body.data.question || '').toLowerCase().includes('ariana'));
            assert.ok(String(res.body.data.question || '').includes('500'));
            assert.ok(String(res.body.data.question || '').includes('1100'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('asks for a new budget when user says adjust budget without a number', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('ab1', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '3100.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'adjust the badget',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'i am married i have 3 kids i wanna rent a house in ariana budget 1000' },
                        { role: 'assistant', content: 'I could not find strong matches in ARIANA. The lowest available option is around 3100 DT. Should I expand nearby areas or adjust your budget?' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.ok(Array.isArray(res.body.data.missing_fields));
            assert.ok(res.body.data.missing_fields.includes('max_budget'));
            assert.ok(String(res.body.data.question || '').toLowerCase().includes('maximum budget'));
            assert.ok(!String(res.body.data.question || '').toLowerCase().includes('lowest available option'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('returns clarification when key fields are missing', async () => {
        const app = createTestApp();
        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({ message: 'I am married and I have 3 kids' });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.ok(Array.isArray(res.body.data.missing_fields));
            assert.ok(res.body.data.missing_fields.includes('transaction_type'));
            assert.ok(res.body.data.missing_fields.includes('max_budget'));
            assert.ok(res.body.data.missing_fields.includes('gouvernorate'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('treats explicit low-budget phrasing as enough to proceed without numeric max_budget', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('lp1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'ARIANA',
                price: '900.00',
            }),
            buildProperty('lp2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'ARIANA',
                price: '1100.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i am a single student, rent in ariana with the lowest budget possible',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'RENT');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, null);
            assert.equal(res.body.data.filters_used.low_budget_mode, true);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('returns clarification for low-budget student requests when only overpriced inventory exists', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('lp3', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '3100.00',
                features: { bedrooms: 3 },
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i am a student and i wanna rent a house with low budget in ariana',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.ok(String(res.body.data.question || '').includes('3100'));
            assert.ok(Array.isArray(res.body.data.missing_fields));
            assert.equal(res.body.data.missing_fields.length, 0);
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('keeps conversation context when user switches intent from rent to buy', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('sw1', {
                transaction_type: 'SALE',
                type: 'APARTMENT',
                gouvernorats: 'ARIANA',
                price: '4200.00',
            }),
            buildProperty('sw2', {
                transaction_type: 'SALE',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '4800.00',
            }),
            buildProperty('sw3', {
                transaction_type: 'SALE',
                type: 'APARTMENT',
                gouvernorats: 'TUNIS',
                price: '4300.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'No, I mean buy.',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'I want to rent in Ariana with budget 5000 dt.' },
                        { role: 'assistant', content: 'I found options for rent in Ariana around your budget.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.transaction_type, 'SALE');
            assert.equal(res.body.data.filters_used.gouvernorate, 'ARIANA');
            assert.equal(res.body.data.filters_used.max_budget, 5000);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => item.gouvernorats === 'ARIANA'));
            assert.ok(res.body.data.items.every((item) => item.transaction_type === 'SALE'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('returns a friendly goodbye when user sends a farewell message', async () => {
        const app = createTestApp();
        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'thanks bye',
                    locale: 'en',
                    history: [
                        { role: 'user', content: 'rent in tunis under 1500' },
                        { role: 'assistant', content: 'I found options for you.' },
                    ],
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'clarification');
            assert.deepEqual(res.body.data.missing_fields, []);
            assert.ok(String(res.body.data.question || '').toLowerCase().includes('goodbye'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('respects strict budget cap when user asks not to suggest above max', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('sb1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'TUNIS',
                price: '1980.00',
            }),
            buildProperty('sb2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'TUNIS',
                price: '2040.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'rent in tunis budget 2000 dt, do not suggest above 2000',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.strict_budget_cap, true);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => Number(item.price) <= 2000));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('keeps location strict when user says no nearby expansion', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('ns1', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'TUNIS',
                price: '1300.00',
            }),
            buildProperty('ns2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'ARIANA',
                price: '1200.00',
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'rent in tunis under 1500, no nearby, no expansion',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.strict_location_only, true);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => item.gouvernorats === 'TUNIS'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('returns best available options when exact filters fail but core constraints are satisfiable', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('bf1', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '2800.00',
                features: { bedrooms: 4 },
            }),
            buildProperty('bf2', {
                transaction_type: 'RENT',
                type: 'APARTMENT',
                gouvernorats: 'ARIANA',
                price: '1850.00',
                features: { bedrooms: 2 },
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'rent house in ariana under 2000',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.equal(res.body.data.filters_used.best_available_fallback, true);
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => Number(item.price) <= 2200));
            assert.ok(String(res.body.data.reply || '').toLowerCase().includes('best available'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('filters oversized 3+ bedroom homes for single student low-budget requests', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        prisma.property.findMany = async () => ([
            buildProperty('lp4', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1200.00',
                features: { bedrooms: 3 },
            }),
            buildProperty('lp5', {
                transaction_type: 'RENT',
                type: 'HOUSE',
                gouvernorats: 'ARIANA',
                price: '1200.00',
                features: { bedrooms: 1 },
            }),
        ]);

        try {
            const res = await request(app)
                .post('/api/recommendations/chat')
                .send({
                    message: 'i am a single student, low budget rent house in ariana',
                    locale: 'en',
                });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.mode, 'recommendations');
            assert.ok(Array.isArray(res.body.data.items));
            assert.ok(res.body.data.items.length >= 1);
            assert.ok(res.body.data.items.every((item) => item.property_id !== 'lp4'));
            assert.ok(res.body.data.items.some((item) => item.property_id === 'lp5'));
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
        }
    });

    it('changes ranking when logged-in client personalization is available', async () => {
        const app = createTestApp();

        const originalPropertyFindMany = prisma.property.findMany;
        const originalClientFindUnique = prisma.client.findUnique;
        const originalFavoriteFindMany = prisma.clientFavoriteProperty.findMany;
        const originalAppointmentFindMany = prisma.appointment.findMany;
        const originalSearchEventFindMany = prisma.clientSearchEvent.findMany;

        const propertyA = buildProperty('pA', {
            type: 'APARTMENT',
            created_at: '2026-04-04T00:00:00.000Z',
        });
        const propertyB = buildProperty('pB', {
            type: 'HOUSE',
            created_at: '2026-04-02T00:00:00.000Z',
        });

        prisma.property.findMany = async () => ([propertyA, propertyB]);
        prisma.client.findUnique = async ({ where }) => {
            if (where?.id === 'client-1') {
                return {
                    id: 'client-1',
                    first_name: 'Client',
                    last_name: 'Test',
                    email: 'client@test.local',
                    phone: null,
                    telegram_id: null,
                    created_at: new Date().toISOString(),
                };
            }
            return null;
        };
        prisma.clientFavoriteProperty.findMany = async () => ([
            {
                property: {
                    transaction_type: 'RENT',
                    type: 'HOUSE',
                    gouvernorats: 'TUNIS',
                    price: '990.00',
                },
            },
        ]);
        prisma.appointment.findMany = async () => ([]);
        prisma.clientSearchEvent.findMany = async () => ([]);

        const token = jwt.sign(
            { role: 'CLIENT' },
            process.env.JWT_SECRET,
            { subject: 'client-1', expiresIn: '1h' }
        );

        try {
            const guestRes = await request(app)
                .post('/api/recommendations/chat')
                .send({ message: 'I want to rent in Tunis with budget 1000 DT' });

            const authRes = await request(app)
                .post('/api/recommendations/chat')
                .set('Authorization', `Bearer ${token}`)
                .send({ message: 'I want to rent in Tunis with budget 1000 DT' });

            assert.equal(guestRes.statusCode, 200);
            assert.equal(authRes.statusCode, 200);
            assert.equal(guestRes.body.data.mode, 'recommendations');
            assert.equal(authRes.body.data.mode, 'recommendations');
            assert.equal(guestRes.body.data.items[0].property_id, 'pA');
            assert.equal(authRes.body.data.items[0].property_id, 'pB');
        } finally {
            prisma.property.findMany = originalPropertyFindMany;
            prisma.client.findUnique = originalClientFindUnique;
            prisma.clientFavoriteProperty.findMany = originalFavoriteFindMany;
            prisma.appointment.findMany = originalAppointmentFindMany;
            prisma.clientSearchEvent.findMany = originalSearchEventFindMany;
        }
    });
});
