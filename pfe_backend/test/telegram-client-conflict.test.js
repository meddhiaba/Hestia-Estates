const assert = require('node:assert/strict');
const { afterEach, describe, it } = require('node:test');

const prisma = require('../src/config/prisma');
const integrationV5 = require('../src/services/integration_v5.service');

const {
  validateRequestedSlot,
  mergeAvailabilityAppointments,
  getExistingAppointmentsForAvailabilityOnDay,
} = integrationV5._private;

const originalFindMany = prisma.appointment.findMany;

afterEach(() => {
  prisma.appointment.findMany = originalFindMany;
});

describe('Telegram booking client conflict protection', () => {
  it('rejects a requested slot when the same client already has an overlapping appointment', () => {
    const validation = validateRequestedSlot({
      selectedDayIso: '2026-06-18T23:00:00.000Z',
      timeString: '09:30',
      durationMinutes: 30,
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      existingAppointments: [
        {
          id: 'apt-client-1',
          start_time: '2026-06-19T08:00:00.000Z',
          end_time: '2026-06-19T10:00:00.000Z',
          client_id: 'client-1',
          agent_id: 'agent-1',
        },
      ],
    });

    assert.equal(validation.ok, false);
    assert.equal(validation.reason, 'overlap');
  });

  it('merges agent and client appointments without duplicating the same booking', () => {
    const merged = mergeAvailabilityAppointments(
      [
        {
          id: 'apt-shared',
          start_time: '2026-06-19T08:00:00.000Z',
          end_time: '2026-06-19T10:00:00.000Z',
          client_id: 'client-1',
          agent_id: 'agent-1',
        },
      ],
      [
        {
          id: 'apt-shared',
          start_time: '2026-06-19T08:00:00.000Z',
          end_time: '2026-06-19T10:00:00.000Z',
          client_id: 'client-1',
          agent_id: 'agent-1',
        },
        {
          id: 'apt-client-only',
          start_time: '2026-06-19T12:00:00.000Z',
          end_time: '2026-06-19T13:00:00.000Z',
          client_id: 'client-1',
          agent_id: 'agent-2',
        },
      ]
    );

    assert.equal(merged.length, 2);
    assert.deepEqual(
      merged.map((appointment) => appointment.id),
      ['apt-shared', 'apt-client-only']
    );
  });

  it('queries both agent and client appointments for same-day availability checks', async () => {
    prisma.appointment.findMany = async ({ where }) => {
      if (where?.agent_id === 'agent-1') {
        return [
          {
            id: 'apt-agent-1',
            start_time: '2026-06-19T13:00:00.000Z',
            end_time: '2026-06-19T14:00:00.000Z',
            client_id: 'client-9',
            agent_id: 'agent-1',
          },
        ];
      }

      if (where?.client_id === 'client-1') {
        return [
          {
            id: 'apt-client-1',
            start_time: '2026-06-19T08:00:00.000Z',
            end_time: '2026-06-19T10:00:00.000Z',
            client_id: 'client-1',
            agent_id: 'agent-7',
          },
        ];
      }

      return [];
    };

    const appointments = await getExistingAppointmentsForAvailabilityOnDay({
      agentId: 'agent-1',
      clientId: 'client-1',
      selectedDate: new Date('2026-06-19T00:00:00.000Z'),
      excludeAppointmentId: null,
    });

    assert.equal(appointments.length, 2);
    assert.deepEqual(
      appointments.map((appointment) => appointment.id),
      ['apt-client-1', 'apt-agent-1']
    );
  });
});
