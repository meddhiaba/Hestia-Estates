import CalendarEventCard from "../CalendarEventCard";
import type { CalendarAppointmentItem } from "@/features/appointments/calendar/types";
import {
  buildMonthGrid,
  getEventsForDate,
  isSameDay,
  sortEventsByStart,
} from "@/features/appointments/calendar/utils";

type CalendarMonthViewProps = {
  events: CalendarAppointmentItem[];
  anchorDate: Date;
  getEditHref?: (appointmentId: string) => string | null;
};

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Renders the calendar month view component.
export default function CalendarMonthView({
  events,
  anchorDate,
  getEditHref,
}: CalendarMonthViewProps) {
  const days = buildMonthGrid(anchorDate);
  const today = new Date();

  return (
    <div className="overflow-x-auto rounded-3xl border border-border bg-card shadow-sm">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-7 border-b border-border bg-muted/30">
          {weekDays.map((day) => (
            <div
              key={day}
              className="px-3 py-3 text-center text-sm font-semibold text-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayEvents = sortEventsByStart(getEventsForDate(events, day));
            const isCurrentMonth = day.getMonth() === anchorDate.getMonth();

            return (
              <div
                key={day.toISOString()}
                className="min-h-[150px] min-w-0 border-b border-r border-border p-2"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={`inline-flex size-8 items-center justify-center rounded-full text-sm ${
                      isSameDay(day, today)
                        ? "bg-brand text-white"
                        : isCurrentMonth
                          ? "text-foreground"
                          : "text-muted"
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>

                <div className="min-w-0 space-y-2">
                  {dayEvents.slice(0, 3).map((event) => (
                    <CalendarEventCard
                      key={event.id}
                      event={event}
                      compact
                      editHref={getEditHref ? getEditHref(event.id) : null}
                    />
                  ))}

                  {dayEvents.length > 3 ? (
                    <div className="text-xs font-medium text-muted">
                      +{dayEvents.length - 3} more
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
