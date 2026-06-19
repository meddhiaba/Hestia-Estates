import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { AgentSummary } from "@/lib/models";

import { AdminAgentDetailsPage } from "@/features/dashboard";

type AgentResponse = {
  success: boolean;
  data: AgentSummary | null;
};

// Renders the dashboard agent details page component.
export default async function DashboardAgentDetailsPage({params}: {params: Promise<{ id: string }>}) {

  const user = await requireDashboardUser("/dashboard/agents");

  if (user.kind === "CLIENT") {notFound();}
  if (user.staff.role !== "ADMIN") {notFound();}

  const { id } = await params;
  const response = await apiFetchServer<AgentResponse>(`/agents/${id}`, {method: "GET"});
  const agent = response?.data;

  if (!agent) {notFound();}

  return (
    <AdminAgentDetailsPage
      staff={user.staff}
      agent={agent}
    />
  );
}