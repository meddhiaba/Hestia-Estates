import CalendarToolbar from "@/features/appointments/components/calendar/CalendarToolbar";
import { getCalendarAppointments } from "@/features/appointments/calendar/appointments";
import { mapAppointmentToCalendarItem } from "@/features/appointments/calendar/mapper";
import type { CalendarView } from "@/features/appointments/calendar/types";
import {
  formatAnchorDateParam,
  parseAnchorDate,
} from "@/features/appointments/calendar/utils";
import CalendarAgendaView from "@/features/appointments/components/calendar/views/CalendarAgendaView";
import CalendarDayView from "@/features/appointments/components/calendar/views/CalendarDayView";
import CalendarMonthView from "@/features/appointments/components/calendar/views/CalendarMonthView";
import CalendarWeekView from "@/features/appointments/components/calendar/views/CalendarWeekView";

type ClientCalendarPageProps = {
  user: {
    client: {
      id: string;
    };
  };
  searchParams: {
    view?: string;
    date?: string;
    status?: string;
  };
  mode?: "calendar" | "appointments";
};

// Handles is calendar view.
function isCalendarView(value?: string): value is CalendarView {
  return value === "month" || value === "week" || value === "day" || value === "agenda";
}

// Renders the client calendar page component.
export default async function ClientCalendarPage({
  user,
  searchParams,
  mode = "calendar",
}: ClientCalendarPageProps) {
  const basePath = mode === "appointments" ? "/dashboard/appointments" : "/dashboard/calendar";
  const title = mode === "appointments" ? "My appointments" : "My calendar";
  const subtitle = mode === "appointments"
    ? "See and review your appointment records."
    : "See your scheduled visits and appointment history.";

  const view: CalendarView = isCalendarView(searchParams.view)
    ? searchParams.view
    : "month";

  const anchorDate = parseAnchorDate(searchParams.date);
  const currentDate = formatAnchorDateParam(anchorDate);
  const status = searchParams.status || "";

  const currentClientId = user.client.id;

  const appointmentsResponse = await getCalendarAppointments({
    view,
    anchorDate,
    clientId: currentClientId,
    status: status || undefined,
    page: 1,
    limit: 100,
  });

  const appointments = appointmentsResponse.data ?? [];
  const events = appointments.map(mapAppointmentToCalendarItem);

  const normalizedParams = {
    view,
    date: currentDate,
    status,
  };
  const allowEditAppointmentNote =
    mode === "appointments" && (view === "day" || view === "agenda");

  return (
    <div className="w-full max-w-full space-y-6 overflow-x-hidden px-4 pb-24 md:pb-16">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {subtitle}
        </p>
      </div>

      <CalendarToolbar
        basePath={basePath}
        view={view}
        anchorDate={anchorDate}
        searchParams={normalizedParams}
      />

      {view === "month" ? (
        <CalendarMonthView events={events} anchorDate={anchorDate} />
      ) : null}

      {view === "week" ? (
        <CalendarWeekView events={events} anchorDate={anchorDate} />
      ) : null}

      {view === "day" ? (
        <CalendarDayView
          events={events}
          anchorDate={anchorDate}
          allowEditAppointmentNote={allowEditAppointmentNote}
        />
      ) : null}

      {view === "agenda" ? (
        <CalendarAgendaView
          events={events}
          allowEditAppointmentNote={allowEditAppointmentNote}
        />
      ) : null}
    </div>
  );
}
