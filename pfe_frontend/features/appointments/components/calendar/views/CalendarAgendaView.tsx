import CalendarEventCard from "../CalendarEventCard";
import type { CalendarAppointmentItem } from "@/features/appointments/calendar/types";
import { sortEventsByStart } from "@/features/appointments/calendar/utils";

type CalendarAgendaViewProps = {
  events: CalendarAppointmentItem[];
  allowCancelAppointment?: boolean;
  allowEditAppointmentNote?: boolean;
  allowEditAgentNote?: boolean;
  allowCompleteAppointment?: boolean;
  getEditHref?: (appointmentId: string) => string | null;
};

// Renders the calendar agenda view component.
export default function CalendarAgendaView({
  events,
  allowCancelAppointment = false,
  allowEditAppointmentNote = false,
  allowEditAgentNote = false,
  allowCompleteAppointment = false,
  getEditHref,
}: CalendarAgendaViewProps) {
  const sorted = sortEventsByStart(events);

  const grouped = sorted.reduce<Record<string, CalendarAppointmentItem[]>>(
    (acc, event) => {
      const key = event.start.slice(0, 10);
      if (!acc[key]) acc[key] = [];
      acc[key].push(event);
      return acc;
    },
    {},
  );
  // console.log(events.forEach(e=>{e.questionnaire_submission_id}))
  return (
    <div className="max-w-full space-y-6">
      {Object.entries(grouped).map(([date, items]) => (
        <div
          key={date}
          className="min-w-0 max-w-full overflow-hidden rounded-3xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="mb-4 break-words text-sm font-semibold text-foreground">
            {new Intl.DateTimeFormat("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(new Date(date))}
          </div>

          <div className="min-w-0 space-y-3">
            {items.map((event) => (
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
          </div>
        </div>
      ))}

      {sorted.length === 0 ? (
        <div className="max-w-full rounded-3xl border border-border bg-card p-6 text-sm text-muted shadow-sm">
          No appointments found.
        </div>
      ) : null}
    </div>
  );
}
