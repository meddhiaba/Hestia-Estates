const DEFAULT_WORKING_HOURS_START = '08:00';
const DEFAULT_WORKING_HOURS_END = '18:00';
const WORKING_HOURS_MINUTES_START = 8 * 60;
const WORKING_HOURS_MINUTES_END = 18 * 60;
const TIME_INPUT_REGEX = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/;

// Normalizes time input.
function normalizeTimeInput(value) {
    const text = String(value || '').trim();
    if (!text) return null;

    const match = text.match(TIME_INPUT_REGEX);
    if (!match) return null;

    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// Handles time to minutes.
function timeToMinutes(value) {
    const normalized = normalizeTimeInput(value);
    if (!normalized) return null;
    const [hour, minute] = normalized.split(':').map(Number);
    return hour * 60 + minute;
}

// Handles minutes to time.
function minutesToTime(minutes) {
    if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) return null;
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// Handles to utc date from time.
function toUtcDateFromTime(value) {
    const normalized = normalizeTimeInput(value);
    if (!normalized) return null;
    return new Date(`1970-01-01T${normalized}:00.000Z`);
}

// Formats time from utc date.
function formatTimeFromUtcDate(value) {
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) return null;
    return `${String(value.getUTCHours()).padStart(2, '0')}:${String(value.getUTCMinutes()).padStart(2, '0')}`;
}

// Validates working hours range.
function validateWorkingHoursRange(startValue, endValue) {
    const start = normalizeTimeInput(startValue);
    const end = normalizeTimeInput(endValue);
    if (!start || !end) return { ok: false, error: 'INVALID_FORMAT' };

    const startMinutes = timeToMinutes(start);
    const endMinutes = timeToMinutes(end);
    if (startMinutes === null || endMinutes === null) return { ok: false, error: 'INVALID_FORMAT' };

    if (startMinutes < WORKING_HOURS_MINUTES_START || startMinutes >= WORKING_HOURS_MINUTES_END) {
        return { ok: false, error: 'START_OUT_OF_RANGE' };
    }
    if (endMinutes <= WORKING_HOURS_MINUTES_START || endMinutes > WORKING_HOURS_MINUTES_END) {
        return { ok: false, error: 'END_OUT_OF_RANGE' };
    }
    if (endMinutes <= startMinutes) {
        return { ok: false, error: 'END_BEFORE_OR_EQUAL_START' };
    }

    return {
        ok: true,
        start,
        end,
        startMinutes,
        endMinutes,
    };
}

// Resolves working hours range.
function resolveWorkingHoursRange(startValue, endValue, { defaultWhenMissing = true } = {}) {
    const normalizedStart = normalizeTimeInput(startValue);
    const normalizedEnd = normalizeTimeInput(endValue);

    const start = normalizedStart || (defaultWhenMissing ? DEFAULT_WORKING_HOURS_START : null);
    const end = normalizedEnd || (defaultWhenMissing ? DEFAULT_WORKING_HOURS_END : null);

    if (!start || !end) return { ok: false, error: 'MISSING_VALUES' };
    return validateWorkingHoursRange(start, end);
}

// Handles working hours validation error message.
function workingHoursValidationErrorMessage(errorCode) {
    if (errorCode === 'START_OUT_OF_RANGE') {
        return "L'heure de debut doit etre comprise entre 08:00 (inclus) et 18:00 (exclus).";
    }
    if (errorCode === 'END_OUT_OF_RANGE') {
        return "L'heure de fin doit etre comprise entre 08:00 (exclus) et 18:00 (inclus).";
    }
    if (errorCode === 'END_BEFORE_OR_EQUAL_START') {
        return "L'heure de fin doit etre strictement superieure a l'heure de debut.";
    }
    if (errorCode === 'MISSING_VALUES') {
        return "Les heures de travail doivent etre fournies.";
    }
    return "Le format des heures doit etre HH:MM ou HH:MM:SS.";
}

module.exports = {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    WORKING_HOURS_MINUTES_START,
    WORKING_HOURS_MINUTES_END,
    normalizeTimeInput,
    timeToMinutes,
    minutesToTime,
    toUtcDateFromTime,
    formatTimeFromUtcDate,
    validateWorkingHoursRange,
    resolveWorkingHoursRange,
    workingHoursValidationErrorMessage,
};
