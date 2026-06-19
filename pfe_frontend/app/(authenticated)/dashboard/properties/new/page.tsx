import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { AgentSummary } from "@/lib/models";

import { AdminPropertyCreatePage } from "@/features/dashboard";

type AgentsResponse = {
  success: boolean;
  data: AgentSummary[];
};

// Renders the new property page component.
export default async function NewPropertyPage() {
  const user = await requireDashboardUser("/dashboard/properties/new");

  if (user.kind === "CLIENT") {notFound();}

  if (user.staff.role !== "ADMIN") {notFound();}

  const response = await apiFetchServer<AgentsResponse>("/agents", {method: "GET"});

  return (
    <AdminPropertyCreatePage
      staff={user.staff}
      agents={response?.data ?? []}
    />
  );
}