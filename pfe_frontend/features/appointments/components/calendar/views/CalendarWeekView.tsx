import CalendarEventCard from "../CalendarEventCard";
import type {
  CalendarAppointmentItem,
  CalendarLayout,
} from "@/features/appointments/calendar/types";
import {
  getEventsForDate,
  getWeekDays,
  sortEventsByStart,
} from "@/features/appointments/calendar/utils";

type CalendarWeekViewProps = {
  events: CalendarAppointmentItem[];
  anchorDate: Date;
  layout?: CalendarLayout;
  getEditHref?: (appointmentId: string) => string | null;
};

// Renders the calendar week view component.
export default function CalendarWeekView({
  events,
  anchorDate,
  layout = "combined",
  getEditHref,
}: CalendarWeekViewProps) {
  const weekDays = getWeekDays(anchorDate);

  if (layout === "grouped") {
    const agentMap = new Map<string, string>();

    events.forEach((event) => {
      agentMap.set(event.agentId, event.agentName);
    });

    const agents = Array.from(agentMap.entries()).map(([id, name]) => ({
      id,
      name,
    }));

    return (
      <div className="space-y-6">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
          >
            <div className="border-b border-border px-4 py-3 text-sm font-semibold">
              {agent.name}
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                <div className="grid grid-cols-7">
                  {weekDays.map((day) => {
                    const dayEvents = sortEventsByStart(
                      getEventsForDate(
                        events.filter((event) => event.agentId === agent.id),
                        day,
                      ),
                    );

                    return (
                      <div
                        key={`${agent.id}-${day.toISOString()}`}
                        className="min-h-[180px] min-w-0 border-r border-border p-3 last:border-r-0"
                      >
                        <div className="mb-3 text-sm font-medium">
                          {new Intl.DateTimeFormat("en-GB", {
                            weekday: "short",
                            day: "numeric",
                          }).format(day)}
                        </div>

                        <div className="min-w-0 space-y-2">
                          {dayEvents.map((event) => (
                            <CalendarEventCard
                              key={event.id}
                              event={event}
                              compact
                              showAgent={false}
                              editHref={getEditHref ? getEditHref(event.id) : null}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-3xl border border-border bg-card shadow-sm">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-7">
          {weekDays.map((day) => {
            const dayEvents = sortEventsByStart(getEventsForDate(events, day));

            return (
              <div
                key={day.toISOString()}
                className="min-h-[240px] min-w-0 border-r border-border p-3 last:border-r-0"
              >
                <div className="mb-3 text-sm font-semibold">
                  {new Intl.DateTimeFormat("en-GB", {
                    weekday: "short",
                    day: "numeric",
                  }).format(day)}
                </div>

                <div className="min-w-0 space-y-2">
                  {dayEvents.map((event) => (
                    <CalendarEventCard
                      key={event.id}
                      event={event}
                      compact
                      editHref={getEditHref ? getEditHref(event.id) : null}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
