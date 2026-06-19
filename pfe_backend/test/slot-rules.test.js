const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const {
  calculateAvailableSlotsForDay,
  formatDisplayTime,
} = require('../src/utils/slot');

describe('Slot rules', () => {
  it('skips lunch break between 12:00 and 13:00 for 60-minute slots', () => {
    const date = new Date('2030-01-15T00:00:00.000Z');

    const slots = calculateAvailableSlotsForDay({
      date,
      workingHoursStart: '09:00',
      workingHoursEnd: '15:00',
      existingAppointments: [],
      slotDurationMinutes: 60,
    });

    const labels = slots.map((slot) => `${formatDisplayTime(slot.start)}-${formatDisplayTime(slot.end)}`);
    assert.deepEqual(labels, ['09:00-10:00', '10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00']);
  });

  it('removes any slot overlapping lunch break for 30-minute slots', () => {
    const date = new Date('2030-01-15T00:00:00.000Z');

    const slots = calculateAvailableSlotsForDay({
      date,
      workingHoursStart: '11:00',
      workingHoursEnd: '14:00',
      existingAppointments: [],
      slotDurationMinutes: 30,
    });

    const labels = slots.map((slot) => `${formatDisplayTime(slot.start)}-${formatDisplayTime(slot.end)}`);
    assert.deepEqual(labels, ['11:00-11:30', '11:30-12:00', '13:00-13:30', '13:30-14:00']);
  });
});

