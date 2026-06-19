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

// Renders the dashboard appointments route component.
export default async function DashboardAppointmentsRoute({ searchParams }: PageProps) {
  const user = await requireDashboardUser("/dashboard/appointments");
  const params = await searchParams;
  const normalizedParams = { view: "agenda", ...params };

  if (user.kind === "CLIENT") {
    return <ClientCalendarPage user={user} searchParams={normalizedParams} mode="appointments" />;
  }

  if (user.staff.role === "ADMIN") {
    return <AdminCalendarPage user={user} searchParams={normalizedParams} mode="appointments" />;
  }

  if (user.staff.role === "AGENT") {
    return <AgentCalendarPage user={user} searchParams={normalizedParams} mode="appointments" />;
  }

  return null;
}
