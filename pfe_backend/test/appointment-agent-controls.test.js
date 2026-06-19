const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const prisma = require('../src/config/prisma');
const appointmentService = require('../src/services/appointment.service');
const {
    parseAppointmentNotes,
    serializeAppointmentNotes,
} = require('../src/utils/appointmentNotes');

function buildAppointment(overrides = {}) {
    return {
        id: 'appointment-1',
        start_time: new Date('2026-06-10T10:00:00.000Z'),
        end_time: new Date('2026-06-10T11:00:00.000Z'),
        status: 'SCHEDULED',
        agent_id: 'agent-1',
        client_id: 'client-1',
        property_id: 'property-1',
        created_at: new Date('2026-06-01T09:00:00.000Z'),
        updated_at: new Date('2026-06-01T09:00:00.000Z'),
        notes: null,
        deleted_at: null,
        agent: {
            id: 'agent-1',
            first_name: 'Agent',
            last_name: 'One',
            email: 'agent@example.com',
            phone: '+21600112233',
        },
        client: {
            id: 'client-1',
            first_name: 'Client',
            last_name: 'One',
            email: 'client@example.com',
            phone: '+21622123456',
        },
        property: {
            id: 'property-1',
            title: 'Test property',
            address: 'Main street',
            price: 100000,
            status: 'AVAILABLE',
        },
        ...overrides,
    };
}

describe('Appointment agent controls', () => {
    it('preserves the agent note when the client updates their note', async () => {
        const originalFindUnique = prisma.appointment.findUnique;
        const originalUpdate = prisma.appointment.update;

        let appointment = buildAppointment({
            notes: serializeAppointmentNotes({
                clientNote: 'Client note',
                agentNote: 'Agent note',
            }),
        });

        prisma.appointment.findUnique = async () => appointment;
        prisma.appointment.update = async ({ data }) => {
            appointment = {
                ...appointment,
                ...data,
            };
            return appointment;
        };

        try {
            const updated = await appointmentService.updateNote(appointment.id, 'Updated client note');
            const parsed = parseAppointmentNotes(updated.notes);

            assert.equal(parsed.clientNote, 'Updated client note');
            assert.equal(parsed.agentNote, 'Agent note');
        } finally {
            prisma.appointment.findUnique = originalFindUnique;
            prisma.appointment.update = originalUpdate;
        }
    });

    it('preserves the client note when the assigned agent updates their own note', async () => {
        const originalFindUnique = prisma.appointment.findUnique;
        const originalUpdate = prisma.appointment.update;

        let appointment = buildAppointment({
            notes: serializeAppointmentNotes({
                clientNote: 'Client note',
                agentNote: 'Old agent note',
            }),
        });

        prisma.appointment.findUnique = async () => appointment;
        prisma.appointment.update = async ({ data }) => {
            appointment = {
                ...appointment,
                ...data,
            };
            return appointment;
        };

        try {
            const updated = await appointmentService.updateAgentNote(appointment.id, 'Fresh agent note', {
                role: 'AGENT',
                agentId: 'agent-1',
            });
            const parsed = parseAppointmentNotes(updated.notes);

            assert.equal(parsed.clientNote, 'Client note');
            assert.equal(parsed.agentNote, 'Fresh agent note');
        } finally {
            prisma.appointment.findUnique = originalFindUnique;
            prisma.appointment.update = originalUpdate;
        }
    });

    it('requires a reason when an agent completes an appointment before the scheduled end', async () => {
        const originalFindUnique = prisma.appointment.findUnique;
        const originalUpdate = prisma.appointment.update;
        const originalNow = Date.now;

        let appointment = buildAppointment({
            start_time: new Date('2026-06-10T10:00:00.000Z'),
            end_time: new Date('2026-06-10T11:00:00.000Z'),
            notes: 'Client note',
        });

        prisma.appointment.findUnique = async () => appointment;
        prisma.appointment.update = async ({ data }) => {
            appointment = {
                ...appointment,
                ...data,
            };
            return appointment;
        };
        Date.now = () => new Date('2026-06-10T10:30:00.000Z').getTime();

        try {
            await assert.rejects(
                appointmentService.completeByAgent(appointment.id, {
                    role: 'AGENT',
                    agentId: 'agent-1',
                }),
                (error) => {
                    assert.equal(error?.statusCode, 400);
                    assert.match(String(error?.message || ''), /completion note/i);
                    return true;
                }
            );

            const result = await appointmentService.completeByAgent(appointment.id, {
                role: 'AGENT',
                agentId: 'agent-1',
                completionNote: 'The visit finished early because the client had to leave.',
            });
            const parsed = parseAppointmentNotes(result.appointment.notes);

            assert.equal(result.appointment.status, 'COMPLETED');
            assert.equal(result.completedDuringAppointment, true);
            assert.equal(parsed.clientNote, 'Client note');
            assert.match(parsed.agentNote || '', /Completion reason:/);
        } finally {
            prisma.appointment.findUnique = originalFindUnique;
            prisma.appointment.update = originalUpdate;
            Date.now = originalNow;
        }
    });
});
