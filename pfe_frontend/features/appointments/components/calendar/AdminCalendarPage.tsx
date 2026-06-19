import AdminCalendarFilters from "./AdminCalendarFilters";
import CalendarToolbar from "@/features/appointments/components/calendar/CalendarToolbar";
import { getCalendarAppointments } from "@/features/appointments/calendar/appointments";
import { getAgentsList } from "@/features/appointments/calendar/agents";
import { mapAppointmentToCalendarItem } from "@/features/appointments/calendar/mapper";
import type { CalendarLayout, CalendarView } from "@/features/appointments/calendar/types";
import { formatAnchorDateParam, parseAnchorDate } from "@/features/appointments/calendar/utils";
import CalendarAgendaView from "@/features/appointments/components/calendar/views/CalendarAgendaView";
import CalendarDayView from "@/features/appointments/components/calendar/views/CalendarDayView";
import CalendarMonthView from "@/features/appointments/components/calendar/views/CalendarMonthView";
import CalendarWeekView from "@/features/appointments/components/calendar/views/CalendarWeekView";
import AppointmentAgendaExport from "@/features/appointments/components/calendar/export/AppointmentAgendaExport";

type AdminCalendarPageProps = {
  user: unknown;
  searchParams: {
    view?: string;
    date?: string;
    agentId?: string;
    layout?: string;
    status?: string;
  };
  mode?: "calendar" | "appointments";
};

// Handles is calendar view.
function isCalendarView(value?: string): value is CalendarView {
  return value === "month" || value === "week" || value === "day" || value === "agenda";
}

// Handles is calendar layout.
function isCalendarLayout(value?: string): value is CalendarLayout {
  return value === "combined" || value === "grouped";
}

// Renders the admin calendar page component.
export default async function AdminCalendarPage({
  searchParams,
  mode = "calendar",
}: AdminCalendarPageProps) {
  const basePath = mode === "appointments" ? "/dashboard/appointments" : "/dashboard/calendar";
  const title = mode === "appointments" ? "Admin appointments" : "Admin calendar";
  const subtitle =
    mode === "appointments"
      ? "Review and manage appointment records across all agents."
      : "Manage appointments across all agents.";

  const view: CalendarView = isCalendarView(searchParams.view) ? searchParams.view : "month";

  const anchorDate = parseAnchorDate(searchParams.date);
  const currentDate = formatAnchorDateParam(anchorDate);
  const agentId = searchParams.agentId || "all";
  const layout: CalendarLayout = isCalendarLayout(searchParams.layout)
    ? searchParams.layout
    : "combined";
  const status = searchParams.status || "";

  const [appointmentsResponse, agentsResponse] = await Promise.all([
    getCalendarAppointments({
      view,
      anchorDate,
      agentId: agentId === "all" ? undefined : agentId,
      status: status || undefined,
      page: 1,
      limit: 100,
    }),
    getAgentsList(1, 100),
  ]);

  const appointments = appointmentsResponse.data ?? [];
  const events = appointments.map(mapAppointmentToCalendarItem);

  // Handles agents.
  const agents = (agentsResponse.data ?? []).map((agent) => ({
    id: agent.id,
    name: `${agent.first_name} ${agent.last_name}`.trim(),
  }));

  const normalizedParams = {
    view,
    date: currentDate,
    agentId,
    layout,
    status,
  };
  const getEditHref =
    mode === "appointments"
      ? (appointmentId: string) => `/dashboard/appointments/${encodeURIComponent(appointmentId)}/edit`
      : undefined;

  return (
    <div className="w-full space-y-6 px-4 pb-16">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>

      <CalendarToolbar
        basePath={basePath}
        view={view}
        anchorDate={anchorDate}
        searchParams={normalizedParams}
      />

      <AdminCalendarFilters
        actionPath={basePath}
        currentDate={currentDate}
        currentView={view}
        currentAgentId={agentId}
        currentLayout={layout}
        currentStatus={status}
        agents={agents}
      />

      {view === "agenda" ? (
        <AppointmentAgendaExport
          hasData={appointments.length > 0}
          view={view}
          anchorDate={anchorDate}
          agentId={agentId}
          status={status}
        />
      ) : null}

      {view === "month" ? (
        <CalendarMonthView events={events} anchorDate={anchorDate} getEditHref={getEditHref} />
      ) : null}

      {view === "week" ? (
        <CalendarWeekView
          events={events}
          anchorDate={anchorDate}
          layout={layout}
          getEditHref={getEditHref}
        />
      ) : null}

      {view === "day" ? (
        <CalendarDayView
          events={events}
          anchorDate={anchorDate}
          layout={layout}
          getEditHref={getEditHref}
        />
      ) : null}

      {view === "agenda" ? (
        <CalendarAgendaView events={events} getEditHref={getEditHref} />
      ) : null}
    </div>
  );
}
