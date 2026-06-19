const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    normalizeTimeInput,
    resolveWorkingHoursRange,
    validateWorkingHoursRange,
} = require('../src/utils/workingHours');

describe('Working hours rules', () => {
    it('normalizes HH:MM and HH:MM:SS formats', () => {
        assert.equal(normalizeTimeInput('8:00'), '08:00');
        assert.equal(normalizeTimeInput('08:00:00'), '08:00');
        assert.equal(normalizeTimeInput('18:00'), '18:00');
    });

    it('defaults to 08:00 -> 18:00 when missing', () => {
        const resolved = resolveWorkingHoursRange(undefined, undefined, { defaultWhenMissing: true });
        assert.equal(resolved.ok, true);
        assert.equal(resolved.start, DEFAULT_WORKING_HOURS_START);
        assert.equal(resolved.end, DEFAULT_WORKING_HOURS_END);
    });

    it('accepts values inside allowed range', () => {
        const resolved = validateWorkingHoursRange('08:00', '18:00');
        assert.equal(resolved.ok, true);
    });

    it('rejects start before 08:00 and end after 18:00', () => {
        assert.equal(validateWorkingHoursRange('07:59', '12:00').ok, false);
        assert.equal(validateWorkingHoursRange('09:00', '18:30').ok, false);
    });

    it('rejects end <= start', () => {
        assert.equal(validateWorkingHoursRange('10:00', '10:00').ok, false);
        assert.equal(validateWorkingHoursRange('11:00', '10:00').ok, false);
    });
});
