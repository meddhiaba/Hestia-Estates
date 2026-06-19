import CalendarEventCard from "../CalendarEventCard";
import type {
  CalendarAppointmentItem,
  CalendarLayout,
} from "@/features/appointments/calendar/types";
import {
  getEventsForDate,
  sortEventsByStart,
} from "@/features/appointments/calendar/utils";

type CalendarDayViewProps = {
  events: CalendarAppointmentItem[];
  anchorDate: Date;
  layout?: CalendarLayout;
  allowCancelAppointment?: boolean;
  allowEditAppointmentNote?: boolean;
  allowEditAgentNote?: boolean;
  allowCompleteAppointment?: boolean;
  getEditHref?: (appointmentId: string) => string | null;
};

// Renders the calendar day view component.
export default function CalendarDayView({
  events,
  anchorDate,
  layout = "combined",
  allowCancelAppointment = false,
  allowEditAppointmentNote = false,
  allowEditAgentNote = false,
  allowCompleteAppointment = false,
  getEditHref,
}: CalendarDayViewProps) {
  const dayEvents = sortEventsByStart(getEventsForDate(events, anchorDate));

  if (layout === "grouped") {
    const grouped = new Map<string, CalendarAppointmentItem[]>();

    dayEvents.forEach((event) => {
      if (!grouped.has(event.agentName)) {
        grouped.set(event.agentName, []);
      }

      grouped.get(event.agentName)?.push(event);
    });

    return (
      <div className="max-w-full space-y-4">
        {Array.from(grouped.entries()).map(([agentName, agentEvents]) => (
          <div
            key={agentName}
            className="min-w-0 max-w-full overflow-hidden rounded-3xl border border-border bg-card p-4 shadow-sm"
          >
            <div className="mb-4 break-words text-sm font-semibold">{agentName}</div>

            <div className="min-w-0 space-y-3">
              {agentEvents.map((event) => (
                <CalendarEventCard
                  key={event.id}
                  event={event}
                  showAgent={false}
                  allowCancelAppointment={allowCancelAppointment}
                  allowEditAppointmentNote={allowEditAppointmentNote}
                  allowEditAgentNote={allowEditAgentNote}
                  allowCompleteAppointment={allowCompleteAppointment}
                  editHref={getEditHref ? getEditHref(event.id) : null}
                />
              ))}
            </div>
          </div>
        ))}

        {dayEvents.length === 0 ? (
          <div className="max-w-full rounded-3xl border border-border bg-card p-6 text-sm text-muted shadow-sm">
            No appointments for this day.
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-3xl border border-border bg-card p-4 shadow-sm">
      <div className="min-w-0 space-y-3">
        {dayEvents.map((event) => (
          <CalendarEventCard
            key={event.id}
            event={event}
            allowCancelAppointment={allowCancelAppointment}
            allowEditAppointmentNote={allowEditAppointmentNote}
            allowEditAgentNote={allowEditAgentNote}
            allowCompleteAppointment={allowCompleteAppointment}
            editHref={getEditHref ? getEditHref(event.id) : null}
          />
        ))}

        {dayEvents.length === 0 ? (
          <div className="text-sm text-muted">No appointments for this day.</div>
        ) : null}
      </div>
    </div>
  );
}
