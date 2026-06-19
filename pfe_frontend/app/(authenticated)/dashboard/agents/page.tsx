// import { notFound } from "next/navigation";

// import { requireDashboardUser } from "@/features/auth/dashboard";
// import { apiFetchServer } from "@/lib/api/server";
// import type { AgentSummary } from "@/lib/models";

// import { AdminAgentsPage } from "@/features/dashboard";

// type AgentsResponse = {
//   success: boolean;
//   data: AgentSummary[];
// };

// export default async function DashboardAgentsPage() {
//   const user = await requireDashboardUser("/dashboard/agents");

//   if (user.kind === "CLIENT") {notFound();}
//   if (user.staff.role !== "ADMIN") {notFound();}

//   const response = await apiFetchServer<AgentsResponse>("/agents", {method: "GET"});

//   return (
//     <AdminAgentsPage
//       staff={user.staff}
//       agents={response?.data ?? []}
//     />
//   );
// }

import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { AgentSummary } from "@/lib/models";

import { AdminAgentsPage } from "@/features/dashboard";

type PageSearchParams = Record<string, string | string[] | undefined>;

// Builds agents query.
function buildAgentsQuery(searchParams: PageSearchParams) {
  const qs = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (value === undefined) continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        const clean = String(item).trim();
        if (clean) qs.append(key, clean);
      }
      continue;
    }

    const clean = String(value).trim();
    if (clean) qs.set(key, clean);
  }

  const queryString = qs.toString();
  return queryString ? `?${queryString}` : "";
}

// Renders the dashboard agents page component.
export default async function DashboardAgentsPage({
  searchParams,
}: {
  searchParams?: PageSearchParams | Promise<PageSearchParams>;
}) {
  const resolvedSearchParams = await Promise.resolve(searchParams ?? {});

  const user = await requireDashboardUser("/dashboard/agents");

  if (user.kind === "CLIENT") {
    notFound();
  }

  if (user.staff.role !== "ADMIN") {
    notFound();
  }

  const queryString = buildAgentsQuery(resolvedSearchParams);

  const response = await apiFetchServer<ApiListSuccess<AgentSummary>>(
    `/agents${queryString}`,
    { method: "GET" },
  );

  return (
    <AdminAgentsPage
      staff={user.staff}
      agents={response.data ?? []}
      pagination={response.pagination}
      searchParams={resolvedSearchParams}
    />
  );
}