import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { Property } from "@/lib/models";

import { AdminPropertyDetailsPage } from "@/features/dashboard";
import { AgentPropertyDetailsPage } from "@/features/dashboard";

type PropertyResponse = {
  success: boolean;
  data: Property | null;
};

// Renders the dashboard property details page component.
export default async function DashboardPropertyDetailsPage({params}: {params: Promise<{ id: string }>}) {
  const user = await requireDashboardUser("/dashboard/properties");

  if (user.kind === "CLIENT") {notFound();}

  const { id } = await params;
  let property: Property | null = null;
  if (user.staff.role === "ADMIN") {
    const query = new URLSearchParams({
      ids: id,
      limit: "1",
      archive_status: "all",
    }).toString();
    const response = await apiFetchServer<ApiListSuccess<Property>>(`/properties?${query}`, { method: "GET" });
    property = response?.data?.[0] ?? null;
  } else {
    const response = await apiFetchServer<PropertyResponse>(`/properties/${id}`, { method: "GET" });
    property = response?.data;
  }

  if (!property) {notFound();}

  if (user.staff.role === "AGENT" && property.agent_id !== user.staff.id) {notFound();}

  if (user.staff.role === "ADMIN") {
    return (
      <AdminPropertyDetailsPage
        staff={user.staff}
        property={property}
      />
    );
  }

  return (
    <AgentPropertyDetailsPage
      staff={user.staff}
      property={property}
    />
  );
}
