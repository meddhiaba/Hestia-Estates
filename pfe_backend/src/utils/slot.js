// Handles pad.
function pad(n) {
  return String(n).padStart(2, '0');
}

// Handles to date key.
function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Formats display date.
function formatDisplayDate(date) {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// Formats display time.
function formatDisplayTime(date) {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// Handles add minutes.
function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

// Parses time to parts.
function parseTimeToParts(timeInput) {
  // Postgres TIME can arrive as string, Date, or object depending on driver/runtime.
  if (timeInput instanceof Date && !Number.isNaN(timeInput.getTime())) {
    return { hour: timeInput.getHours(), minute: timeInput.getMinutes() };
  }

  if (typeof timeInput === 'object' && timeInput !== null) {
    const rawHour = timeInput.hour ?? timeInput.hours;
    const rawMinute = timeInput.minute ?? timeInput.minutes;
    if (rawHour !== undefined || rawMinute !== undefined) {
      const hour = Number(rawHour ?? 0);
      const minute = Number(rawMinute ?? 0);
      if (Number.isFinite(hour) && Number.isFinite(minute)) {
        return { hour, minute };
      }
    }
  }

  const raw = String(timeInput ?? '').trim();
  const match = raw.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);
  if (match) {
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      return { hour, minute };
    }
  }

  throw new TypeError(`Invalid time value: ${raw || typeof timeInput}`);
}

// Builds date time.
function buildDateTime(dayDate, timeString) {
  const { hour, minute } = parseTimeToParts(timeString);
  const d = new Date(dayDate);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// Returns day name.
function getDayName(date) {
  const names = [
    'SUNDAY',
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
  ];
  return names[date.getDay()];
}

// Handles overlaps.
function overlaps(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

const DEFAULT_LUNCH_BREAK_START = '12:00';
const DEFAULT_LUNCH_BREAK_END = '13:00';

// Handles is lunch break overlap.
function isLunchBreakOverlap({ slotStart, slotEnd, date, lunchBreakStart, lunchBreakEnd }) {
  const lunchStart = buildDateTime(date, lunchBreakStart);
  const lunchEnd = buildDateTime(date, lunchBreakEnd);
  return overlaps(slotStart, slotEnd, lunchStart, lunchEnd);
}

//replaced
function getNext14Days(workingDays) {
  if (!Array.isArray(workingDays) || workingDays.length === 0) {
    return [];
  }

  const normalizedWorkingDays = workingDays
    .map((day) => Number(day))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);

  const uniqueWorkingDays = [...new Set(normalizedWorkingDays)];

  if (!uniqueWorkingDays.length) {
    return [];
  }

  const results = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let cursor = new Date(today);
  let safety = 0;

  while (results.length < 14 && safety < 60) {
    const dayNumber = cursor.getDay();

    if (uniqueWorkingDays.includes(dayNumber)) {
      results.push(new Date(cursor));
    }

    cursor.setDate(cursor.getDate() + 1);
    safety += 1;
  }

  return results;
}

// Handles calculate available slots for day.
function calculateAvailableSlotsForDay({
  date,
  workingHoursStart,
  workingHoursEnd,
  existingAppointments,
  slotDurationMinutes = 60,
  lunchBreakStart = DEFAULT_LUNCH_BREAK_START,
  lunchBreakEnd = DEFAULT_LUNCH_BREAK_END,
}) {
  const dayStart = buildDateTime(date, workingHoursStart);
  const dayEnd = buildDateTime(date, workingHoursEnd);

  const slots = [];
  const now = new Date();

  let cursor = new Date(dayStart);

  while (addMinutes(cursor, slotDurationMinutes) <= dayEnd) {
    const slotStart = new Date(cursor);
    const slotEnd = addMinutes(slotStart, slotDurationMinutes);

    const isPast = slotStart <= now;
    const isLunch = isLunchBreakOverlap({
      slotStart,
      slotEnd,
      date,
      lunchBreakStart,
      lunchBreakEnd,
    });
    const isTaken = existingAppointments.some((appt) =>
      overlaps(slotStart, slotEnd, new Date(appt.start_time), new Date(appt.end_time))
    );

    if (!isPast && !isLunch && !isTaken) {
      slots.push({
        start: slotStart,
        end: slotEnd,
        label: `${formatDisplayTime(slotStart)} - ${formatDisplayTime(slotEnd)}`,
      });
    }

    cursor = addMinutes(cursor, slotDurationMinutes);
  }

  return slots;
}

module.exports = {
  toDateKey,
  formatDisplayDate,
  formatDisplayTime,
  getNext14Days,
  calculateAvailableSlotsForDay,
  DEFAULT_LUNCH_BREAK_START,
  DEFAULT_LUNCH_BREAK_END,
  isLunchBreakOverlap,
};
