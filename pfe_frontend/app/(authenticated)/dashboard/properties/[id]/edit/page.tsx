import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { AgentSummary, Property } from "@/lib/models";

import { AdminPropertyEditPage } from "@/features/dashboard";

type AgentsResponse = {
  success: boolean;
  data: AgentSummary[];
};

// Renders the dashboard property edit page component.
export default async function DashboardPropertyEditPage({params}: {params: Promise<{ id: string }>}) {
  const user = await requireDashboardUser("/dashboard/properties");

  if (user.kind === "CLIENT") {notFound();}

  if (user.staff.role !== "ADMIN") {notFound();}

  const { id } = await params;
  // Dashboard edit must not use public /properties/${id} fetch because it can false-404 for staff/admin flows.
  const propertyQuery = new URLSearchParams({
    ids: id,
    limit: "1",
    archive_status: "all",
  }).toString();

  const [propertyResponse, agentsResponse] = await Promise.all([
    apiFetchServer<ApiListSuccess<Property>>(`/properties?${propertyQuery}`, { method: "GET" }),
    apiFetchServer<AgentsResponse>("/agents", { method: "GET" }),
  ]);

  const property = propertyResponse?.data?.[0] ?? null;
  const agents = agentsResponse?.data ?? [];

  if (!property) {notFound();}

  return (
    <AdminPropertyEditPage
      staff={user.staff}
      property={property}
      agents={agents}
    />
  );
}
