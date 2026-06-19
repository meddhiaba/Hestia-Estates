import AgentCalendarFilters from "./AgentCalendarFilters";
import CalendarToolbar from "@/features/appointments/components/calendar/CalendarToolbar";
import { getCalendarAppointments } from "@/features/appointments/calendar/appointments";
import { mapAppointmentToCalendarItem } from "@/features/appointments/calendar/mapper";
import type {CalendarLayout,CalendarView} from "@/features/appointments/calendar/types";
import {formatAnchorDateParam,parseAnchorDate} from "@/features/appointments/calendar/utils";
import CalendarAgendaView from "@/features/appointments/components/calendar/views/CalendarAgendaView";
import CalendarDayView from "@/features/appointments/components/calendar/views/CalendarDayView";
import CalendarMonthView from "@/features/appointments/components/calendar/views/CalendarMonthView";
import CalendarWeekView from "@/features/appointments/components/calendar/views/CalendarWeekView";

type AgentCalendarPageProps = {
  user: {
    staff: {
      id: string;
    };
  };
  searchParams: {
    view?: string;
    date?: string;
    layout?: string;
    status?: string;
  };
  mode?: "calendar" | "appointments";
};

// Handles is calendar view.
function isCalendarView(value?: string): value is CalendarView {
  return value === "month" || value === "week" || value === "day" || value === "agenda";
}

// Renders the agent calendar page component.
export default async function AgentCalendarPage({
  user,
  searchParams,
  mode = "calendar",
}: AgentCalendarPageProps) {
  const basePath = mode === "appointments" ? "/dashboard/appointments" : "/dashboard/calendar";
  const title = mode === "appointments" ? "My appointments" : "My calendar";
  const subtitle = mode === "appointments"
    ? "Review and manage all your appointment records."
    : "View and manage your appointments.";

  const view: CalendarView = isCalendarView(searchParams.view) ? searchParams.view : "month";

  const anchorDate = parseAnchorDate(searchParams.date);
  const currentDate = formatAnchorDateParam(anchorDate);
  const layout: CalendarLayout = "combined";
  const status = searchParams.status || "";

  const currentAgentId = user.staff.id;

  const appointmentsResponse = await getCalendarAppointments({
    view,
    anchorDate,
    agentId: currentAgentId,
    status: status || undefined,
    page: 1,
    limit: 100,
  });

  const appointments = appointmentsResponse.data ?? [];
  const events = appointments.map(mapAppointmentToCalendarItem);

  const normalizedParams = {
    view,
    date: currentDate,
    layout,
    status,
  };

  const allowCancelAppointment =
    mode === "appointments" && (view === "day" || view === "agenda");
  const allowAgentActions =
    mode === "appointments" && (view === "day" || view === "agenda");

  return (
    <div className="w-full space-y-6 px-4 pb-16">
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

      <AgentCalendarFilters
        actionPath={basePath}
        currentDate={currentDate}
        currentView={view}
        currentStatus={status}
      />

      {view === "month" ? (
        <CalendarMonthView events={events} anchorDate={anchorDate} />
      ) : null}

      {view === "week" ? (
        <CalendarWeekView
          events={events}
          anchorDate={anchorDate}
          layout={layout}
        />
      ) : null}

      {view === "day" ? (
        <CalendarDayView
          events={events}
          anchorDate={anchorDate}
          layout={layout}
          allowCancelAppointment={allowCancelAppointment}
          allowEditAgentNote={allowAgentActions}
          allowCompleteAppointment={allowAgentActions}
        />
      ) : null}

      {view === "agenda" ? (
        <CalendarAgendaView
          events={events}
          allowCancelAppointment={allowCancelAppointment}
          allowEditAgentNote={allowAgentActions}
          allowCompleteAppointment={allowAgentActions}
        />
      ) : null}
    </div>
  );
}
