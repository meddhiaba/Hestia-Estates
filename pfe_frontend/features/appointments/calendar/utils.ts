import type {
  CalendarAppointmentItem,
  CalendarRange,
  CalendarView,
} from "./types";

// Handles clone date.
function cloneDate(date: Date) {
  return new Date(date.getTime());
}

// Parses anchor date.
export function parseAnchorDate(value?: string) {
  if (!value) return new Date();

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date();

  return parsed;
}

// Handles start of day.
export function startOfDay(date: Date) {
  const d = cloneDate(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Handles end of day.
export function endOfDay(date: Date) {
  const d = cloneDate(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

// Handles start of week.
export function startOfWeek(date: Date) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

// Handles end of week.
export function endOfWeek(date: Date) {
  const d = startOfWeek(date);
  d.setDate(d.getDate() + 6);
  return endOfDay(d);
}

// Handles start of month.
export function startOfMonth(date: Date) {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

// Handles end of month.
export function endOfMonth(date: Date) {
  const d = startOfMonth(date);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return endOfDay(d);
}

// Returns range for view.
export function getRangeForView(view: CalendarView, anchorDate: Date): CalendarRange {
  if (view === "day") {
    return {
      start: startOfDay(anchorDate),
      end: endOfDay(anchorDate),
    };
  }

  if (view === "week") {
    return {
      start: startOfWeek(anchorDate),
      end: endOfWeek(anchorDate),
    };
  }

  if (view === "agenda") {
    const start = startOfDay(anchorDate);
    const end = cloneDate(start);
    end.setDate(end.getDate() + 29);
    return { start, end: endOfDay(end) };
  }

  return {
    start: startOfWeek(startOfMonth(anchorDate)),
    end: endOfWeek(endOfMonth(anchorDate)),
  };
}

// Returns next anchor date.
export function getNextAnchorDate(view: CalendarView, anchorDate: Date) {
  const d = cloneDate(anchorDate);

  if (view === "day") {
    d.setDate(d.getDate() + 1);
    return d;
  }

  if (view === "week") {
    d.setDate(d.getDate() + 7);
    return d;
  }

  if (view === "agenda") {
    d.setDate(d.getDate() + 30);
    return d;
  }

  d.setMonth(d.getMonth() + 1);
  return d;
}

// Returns previous anchor date.
export function getPreviousAnchorDate(view: CalendarView, anchorDate: Date) {
  const d = cloneDate(anchorDate);

  if (view === "day") {
    d.setDate(d.getDate() - 1);
    return d;
  }

  if (view === "week") {
    d.setDate(d.getDate() - 7);
    return d;
  }

  if (view === "agenda") {
    d.setDate(d.getDate() - 30);
    return d;
  }

  d.setMonth(d.getMonth() - 1);
  return d;
}

// Formats anchor date param.
export function formatAnchorDateParam(date: Date) {
  return date.toISOString().slice(0, 10);
}

// Formats toolbar title.
export function formatToolbarTitle(view: CalendarView, anchorDate: Date) {
  if (view === "day") {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(anchorDate);
  }

  if (view === "week") {
    const start = startOfWeek(anchorDate);
    const end = endOfWeek(anchorDate);

    return `${new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
    }).format(start)} - ${new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(end)}`;
  }

  if (view === "agenda") {
    const range = getRangeForView(view, anchorDate);

    return `${new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
    }).format(range.start)} - ${new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(range.end)}`;
  }

  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
  }).format(anchorDate);
}

// Handles is same day.
export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Handles event occurs on date.
export function eventOccursOnDate(event: CalendarAppointmentItem, date: Date) {
  const start = new Date(event.start);
  const end = new Date(event.end);
  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);

  return start <= dayEnd && end >= dayStart;
}

// Returns events for date.
export function getEventsForDate(
  events: CalendarAppointmentItem[],
  date: Date,
) {
  return events.filter((event) => eventOccursOnDate(event, date));
}

// Returns status classes.
export function getStatusClasses(status: CalendarAppointmentItem["status"]) {
  switch (status) {
    case "CONFIRMED":
      return "border-emerald-200 bg-emerald-100 text-emerald-700";
    case "CANCELLED":
      return "border-rose-200 bg-rose-100 text-rose-700";
    case "COMPLETED":
      return "border-slate-200 bg-slate-100 text-slate-700";
    case "SCHEDULED":
    default:
      return "border-blue-200 bg-blue-100 text-blue-700";
  }
}

// Builds month grid.
export function buildMonthGrid(anchorDate: Date) {
  const range = getRangeForView("month", anchorDate);
  const days: Date[] = [];
  const cursor = new Date(range.start);

  while (cursor <= range.end) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
}

// Returns week days.
export function getWeekDays(anchorDate: Date) {
  const start = startOfWeek(anchorDate);

  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

// Handles sort events by start.
export function sortEventsByStart(events: CalendarAppointmentItem[]) {
  return [...events].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  );
}

// Formats time.
export function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}