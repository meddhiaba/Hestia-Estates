import { requireDashboardUser } from "@/features/auth/dashboard";

import { AdminCalendarPage } from "@/features/appointments";
import { AgentCalendarPage } from "@/features/appointments";
import { ClientCalendarPage } from "@/features/appointments";

type PageProps = {
  searchParams: Promise<{
    view?: string;
    date?: string;
    agentId?: string;
    layout?: string;
    status?: string;
  }>;
};

// Renders the dashboard calendar route component.
export default async function DashboardCalendarRoute({searchParams}: PageProps) {
  const user = await requireDashboardUser("/dashboard/calendar");
  const params = await searchParams;

  if (user.kind === "CLIENT") { return <ClientCalendarPage user={user} searchParams={params} mode="calendar" />;}

  if (user.staff.role === "ADMIN") { return <AdminCalendarPage user={user} searchParams={params} mode="calendar" />;}

  if (user.staff.role === "AGENT") { return <AgentCalendarPage user={user} searchParams={params} mode="calendar" />;}

  return null;
}
