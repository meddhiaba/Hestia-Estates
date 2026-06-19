const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

process.env.GOOGLE_AVAILABILITY_STRICT = 'false';
process.env.N8N_GOOGLE_BUSY_WEBHOOK_URL = 'https://calendar.example/webhook/google-calendar-busy';

const prisma = require('../src/config/prisma');
const integrationService = require('../src/services/integration.service');
const appointmentService = require('../src/services/appointment.service');

function getNextWorkingDay() {
    const day = new Date();
    day.setHours(0, 0, 0, 0);

    for (let offset = 1; offset <= 14; offset += 1) {
        const candidate = new Date(day);
        candidate.setDate(candidate.getDate() + offset);
        const weekDay = candidate.getDay();
        if (weekDay >= 1 && weekDay <= 5) {
            return candidate;
        }
    }

    const fallback = new Date(day);
    fallback.setDate(fallback.getDate() + 1);
    return fallback;
}

function toDayKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function buildLocalDate(day, hour, minute = 0) {
    const date = new Date(day);
    date.setHours(hour, minute, 0, 0);
    return date;
}

function buildAgent(id = 'agent-1') {
    return {
        id,
        email: 'agent@example.com',
        google_calendar_id: 'agent@example.com',
        working_days: [1, 2, 3, 4, 5],
        working_hours_start: new Date('1970-01-01T08:00:00.000Z'),
        working_hours_end: new Date('1970-01-01T18:00:00.000Z'),
        timezone: 'Africa/Tunis',
    };
}

describe('Google Calendar availability integration', () => {
    it('removes Google-busy slots from the Telegram availability flow', async () => {
        const targetDay = getNextWorkingDay();
        const busyStart = buildLocalDate(targetDay, 9);
        const busyEnd = buildLocalDate(targetDay, 10);

        const originalAgentFindUnique = prisma.agent.findUnique;
        const originalAppointmentFindMany = prisma.appointment.findMany;
        const originalFetch = global.fetch;

        prisma.agent.findUnique = async () => buildAgent();
        prisma.appointment.findMany = async () => [];
        global.fetch = async () => ({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
                busy: [
                    {
                        start: busyStart.toISOString(),
                        end: busyEnd.toISOString(),
                    },
                ],
            }),
        });

        try {
            const slots = await integrationService.computeAvailableSlotsForDay(
                'agent-1',
                toDayKey(targetDay),
                'Africa/Tunis',
                null,
                5
            );

            assert.ok(Array.isArray(slots));
            assert.ok(slots.length > 0);
            assert.equal(
                slots.some((slot) => slot.start === busyStart.toISOString()),
                false
            );
        } finally {
            prisma.agent.findUnique = originalAgentFindUnique;
            prisma.appointment.findMany = originalAppointmentFindMany;
            global.fetch = originalFetch;
        }
    });

    it('rejects appointment creation when Google Calendar reports the slot as busy', async () => {
        const targetDay = getNextWorkingDay();
        const slotStart = buildLocalDate(targetDay, 9);
        const slotEnd = buildLocalDate(targetDay, 10);

        const originalAgentFindUnique = prisma.agent.findUnique;
        const originalClientFindUnique = prisma.client.findUnique;
        const originalPropertyFindUnique = prisma.property.findUnique;
        const originalAppointmentFindMany = prisma.appointment.findMany;
        const originalFetch = global.fetch;

        prisma.agent.findUnique = async () => buildAgent();
        prisma.client.findUnique = async () => ({ id: 'client-1', deleted_at: null });
        prisma.property.findUnique = async () => ({ id: 'property-1', deleted_at: null });
        prisma.appointment.findMany = async () => [];
        global.fetch = async () => ({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
                busy: [
                    {
                        start: slotStart.toISOString(),
                        end: slotEnd.toISOString(),
                    },
                ],
            }),
        });

        try {
            await assert.rejects(
                appointmentService.create({
                    agent_id: 'agent-1',
                    client_id: 'client-1',
                    property_id: 'property-1',
                    start_time: slotStart.toISOString(),
                    end_time: slotEnd.toISOString(),
                }),
                (error) => {
                    assert.equal(error?.statusCode, 409);
                    assert.match(String(error?.message || ''), /creneau|créneau|google calendar/i);
                    return true;
                }
            );
        } finally {
            prisma.agent.findUnique = originalAgentFindUnique;
            prisma.client.findUnique = originalClientFindUnique;
            prisma.property.findUnique = originalPropertyFindUnique;
            prisma.appointment.findMany = originalAppointmentFindMany;
            global.fetch = originalFetch;
        }
    });
});
