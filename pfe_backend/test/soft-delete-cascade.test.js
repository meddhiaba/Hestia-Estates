const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const prisma = require('../src/config/prisma');
const agentService = require('../src/services/agent.service');
const propertyService = require('../src/services/property.service');
const appointmentService = require('../src/services/appointment.service');

describe('Soft delete propagation', () => {
    it('archives an agent, that agent properties, and linked appointments together', async () => {
        const originalFindUnique = prisma.agent.findUnique;
        const originalTransaction = prisma.$transaction;

        const calls = {};

        prisma.agent.findUnique = async () => ({
            id: 'agent-1',
            first_name: 'Agent',
            last_name: 'One',
            email: 'agent@example.com',
            status: 'ACTIVE',
            deleted_at: null,
            properties: [],
            _count: { properties: 2, appointments: 3 },
        });
        prisma.$transaction = async (callback) => callback({
            property: {
                findMany: async (args) => {
                    calls.propertyFindMany = args;
                    return [{ id: 'property-1' }, { id: 'property-2' }];
                },
                updateMany: async (args) => {
                    calls.propertyUpdateMany = args;
                    return { count: 2 };
                },
            },
            appointment: {
                updateMany: async (args) => {
                    calls.appointmentUpdateMany = args;
                    return { count: 3 };
                },
            },
            agent: {
                update: async (args) => {
                    calls.agentUpdate = args;
                    return {
                        id: 'agent-1',
                        status: args.data.status,
                        deleted_at: args.data.deleted_at,
                    };
                },
            },
        });

        try {
            const deleted = await agentService.delete('agent-1');

            assert.equal(deleted.status, 'DELETED');
            assert.deepEqual(calls.propertyFindMany.where, { agent_id: 'agent-1' });
            assert.deepEqual(calls.appointmentUpdateMany.where, {
                deleted_at: null,
                OR: [
                    { agent_id: 'agent-1' },
                    { property_id: { in: ['property-1', 'property-2'] } },
                ],
            });
            assert.equal(calls.appointmentUpdateMany.data.status, 'CANCELLED');
            assert.equal(calls.propertyUpdateMany.data.offer_type, 'SUSPENDED');
            assert.equal(calls.agentUpdate.data.status, 'DELETED');
            assert.equal(
                calls.appointmentUpdateMany.data.deleted_at.getTime(),
                calls.agentUpdate.data.deleted_at.getTime()
            );
            assert.equal(
                calls.propertyUpdateMany.data.deleted_at.getTime(),
                calls.agentUpdate.data.deleted_at.getTime()
            );
        } finally {
            prisma.agent.findUnique = originalFindUnique;
            prisma.$transaction = originalTransaction;
        }
    });

    it('archives a property and its appointments together', async () => {
        const originalFindUnique = prisma.property.findUnique;
        const originalTransaction = prisma.$transaction;

        const calls = {};

        prisma.property.findUnique = async () => ({
            id: 'property-1',
            title: 'Family house',
            status: 'AVAILABLE',
            offer_type: 'ACTIVE',
            deleted_at: null,
            agent_id: 'agent-1',
            agent: { id: 'agent-1', first_name: 'Agent', last_name: 'One' },
            media_items: [],
            questionnaire: null,
        });
        prisma.$transaction = async (callback) => callback({
            appointment: {
                updateMany: async (args) => {
                    calls.appointmentUpdateMany = args;
                    return { count: 2 };
                },
            },
            property: {
                update: async (args) => {
                    calls.propertyUpdate = args;
                    return {
                        id: 'property-1',
                        deleted_at: args.data.deleted_at,
                        offer_type: args.data.offer_type,
                    };
                },
            },
        });

        try {
            const deleted = await propertyService.delete('property-1');

            assert.equal(deleted.offer_type, 'SUSPENDED');
            assert.deepEqual(calls.appointmentUpdateMany.where, {
                property_id: 'property-1',
                deleted_at: null,
            });
            assert.equal(calls.appointmentUpdateMany.data.status, 'CANCELLED');
            assert.equal(calls.propertyUpdate.data.offer_type, 'SUSPENDED');
            assert.equal(
                calls.appointmentUpdateMany.data.deleted_at.getTime(),
                calls.propertyUpdate.data.deleted_at.getTime()
            );
        } finally {
            prisma.property.findUnique = originalFindUnique;
            prisma.$transaction = originalTransaction;
        }
    });
});

describe('Soft delete visibility guards', () => {
    it('hides appointments linked to deleted relations', async () => {
        const originalFindUnique = prisma.appointment.findUnique;

        prisma.appointment.findUnique = async () => ({
            id: 'appointment-1',
            deleted_at: null,
            agent_id: 'agent-1',
            client_id: 'client-1',
            property_id: 'property-1',
            agent: {
                id: 'agent-1',
                first_name: 'Agent',
                last_name: 'One',
                email: 'agent@example.com',
                phone: '+21600112233',
                status: 'DELETED',
                deleted_at: new Date('2026-06-15T08:00:00.000Z'),
            },
            client: {
                id: 'client-1',
                first_name: 'Client',
                last_name: 'One',
                email: 'client@example.com',
                phone: '+21622123456',
                deleted_at: null,
            },
            property: {
                id: 'property-1',
                title: 'Family house',
                address: 'Ariana',
                price: 100000,
                status: 'AVAILABLE',
                deleted_at: null,
            },
        });

        try {
            await assert.rejects(
                appointmentService.getById('appointment-1'),
                (error) => {
                    assert.equal(error?.statusCode, 404);
                    return true;
                }
            );
        } finally {
            prisma.appointment.findUnique = originalFindUnique;
        }
    });

    it('filters appointment listings to active relations only', async () => {
        const originalFindMany = prisma.appointment.findMany;
        const originalCount = prisma.appointment.count;

        const calls = {};

        prisma.appointment.findMany = async (args) => {
            calls.findMany = args;
            return [];
        };
        prisma.appointment.count = async (args) => {
            calls.count = args;
            return 0;
        };

        try {
            await appointmentService.list({});

            const expectedWhere = {
                deleted_at: null,
                agent: {
                    is: {
                        deleted_at: null,
                        status: { not: 'DELETED' },
                    },
                },
                client: {
                    is: {
                        deleted_at: null,
                    },
                },
                property: {
                    is: {
                        deleted_at: null,
                        agent: {
                            is: {
                                deleted_at: null,
                                status: { not: 'DELETED' },
                            },
                        },
                    },
                },
            };

            assert.deepEqual(calls.findMany.where, expectedWhere);
            assert.deepEqual(calls.count.where, expectedWhere);
        } finally {
            prisma.appointment.findMany = originalFindMany;
            prisma.appointment.count = originalCount;
        }
    });

    it('filters property listings to active agents only', async () => {
        const originalFindMany = prisma.property.findMany;
        const originalCount = prisma.property.count;

        const calls = {};

        prisma.property.findMany = async (args) => {
            calls.findMany = args;
            return [];
        };
        prisma.property.count = async (args) => {
            calls.count = args;
            return 0;
        };

        try {
            await propertyService.list({});

            assert.deepEqual(calls.findMany.where.agent, {
                is: {
                    deleted_at: null,
                    status: { not: 'DELETED' },
                },
            });
            assert.deepEqual(calls.count.where.agent, {
                is: {
                    deleted_at: null,
                    status: { not: 'DELETED' },
                },
            });
        } finally {
            prisma.property.findMany = originalFindMany;
            prisma.property.count = originalCount;
        }
    });
});
