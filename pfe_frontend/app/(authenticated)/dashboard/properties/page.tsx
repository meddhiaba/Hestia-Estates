// import { notFound } from "next/navigation";

// import { requireDashboardUser } from "@/features/auth/dashboard";
// import { apiFetchServer } from "@/lib/api/server";
// import type { Property } from "@/lib/models";

// import { AdminPropertiesPage } from "@/features/dashboard";
// import { AgentPropertiesPage } from "@/features/dashboard";

// type PropertiesResponse = {
//   success: boolean;
//   data: Property[];
// };

// export default async function DashboardPropertiesPage() {
//   const user = await requireDashboardUser("/dashboard/properties");

//   if (user.kind === "CLIENT") {notFound();}

//   if (user.staff.role === "ADMIN") {
//     const response = await apiFetchServer<PropertiesResponse>("/properties", {method: "GET"});

//     const properties = response?.data ?? [];

//     return (
//       <AdminPropertiesPage
//         staff={user.staff}
//         properties={properties}
//       />
//     );
//   }

//   if (user.staff.role === "AGENT") {
//     const response = await apiFetchServer<PropertiesResponse>("/properties/me/assigned",{method: "GET"});

//     const assignedProperties = response?.data ?? [];

//     return (
//       <AgentPropertiesPage
//         staff={user.staff}
//         properties={assignedProperties}
//       />
//     );
//   }
// }

import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess, ApiListSuccess } from "@/lib/api/types";
import type { Property } from "@/lib/models";

import { AdminPropertiesPage } from "@/features/dashboard";
import { AgentPropertiesPage } from "@/features/dashboard";

type PageSearchParams = Record<string, string | string[] | undefined>;

const ADMIN_PROPERTY_UI_FILTER_KEYS = new Set([
  "page",
  "limit",
  "search",
  "status",
  "archive_status",
  "transaction_type",
  "type",
  "gouvernorats",
  "agent_id",
  "min_price",
  "max_price",
  "min_surface",
  "max_surface",
  "sort_by",
  "sort_order",
  "ids",
]);

const ADMIN_PROPERTY_API_FILTER_KEYS = new Set([
  "page",
  "limit",
  "search",
  "status",
  "archive_status",
  "transaction_type",
  "type",
  "gouvernorats",
  "agent_id",
  "min_price",
  "max_price",
  "min_surface",
  "max_surface",
  "sort_by",
  "sort_order",
  "ids",
]);

const AGENT_PROPERTY_FILTER_KEYS = new Set([
  "page",
  "limit",
  "search",
  "status",
  "type",
  "transaction_type",
  "sort_by",
  "sort_order",
]);

type AgentRatingSummary = { average: number; count: number };
type AgentRecentReview = {
  id: string;
  score: number;
  comment?: string | null;
  created_at: string;
  updated_at: string;
  client?: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
  appointment?: {
    id: string;
    property?: {
      id: string;
      title: string;
    } | null;
  } | null;
};

// Handles pick allowed search params.
function pickAllowedSearchParams(
  searchParams: PageSearchParams,
  allowedKeys: Set<string>,
): PageSearchParams {
  const picked: PageSearchParams = {};

  for (const [key, value] of Object.entries(searchParams)) {
    if (!allowedKeys.has(key)) continue;
    picked[key] = value;
  }

  return picked;
}

// Builds properties query.
function buildPropertiesQuery(searchParams: PageSearchParams) {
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

// Renders the dashboard properties page component.
export default async function DashboardPropertiesPage({
  searchParams,
}: {
  searchParams?: PageSearchParams | Promise<PageSearchParams>;
}) {
  const resolvedSearchParams = await Promise.resolve(searchParams ?? {});

  const user = await requireDashboardUser("/dashboard/properties");

  if (user.kind === "CLIENT") {
    notFound();
  }

  if (user.staff.role === "ADMIN") {
    const adminUiSearchParams = pickAllowedSearchParams(
      resolvedSearchParams,
      ADMIN_PROPERTY_UI_FILTER_KEYS,
    );
    const adminApiSearchParams = pickAllowedSearchParams(
      adminUiSearchParams,
      ADMIN_PROPERTY_API_FILTER_KEYS,
    );
    const queryString = buildPropertiesQuery(adminApiSearchParams);

    const response = await apiFetchServer<ApiListSuccess<Property>>(
      `/properties${queryString}`,
      { method: "GET" },
    );

    return (
      <AdminPropertiesPage
        staff={user.staff}
        properties={response.data ?? []}
        pagination={response.pagination}
        searchParams={adminUiSearchParams}
      />
    );
  }

  if (user.staff.role === "AGENT") {
    const agentSearchParams = pickAllowedSearchParams(
      resolvedSearchParams,
      AGENT_PROPERTY_FILTER_KEYS,
    );
    const queryString = buildPropertiesQuery(agentSearchParams);

    const [response, ratingSummaryResponse, recentReviewsResponse] = await Promise.allSettled([
      apiFetchServer<ApiListSuccess<Property>>(
        `/properties/me/assigned${queryString}`,
        { method: "GET" },
      ),
      apiFetchServer<ApiItemSuccess<AgentRatingSummary>>(
        `/reviews/agents/${user.staff.id}/summary`,
        { method: "GET" },
      ),
      apiFetchServer<ApiListSuccess<AgentRecentReview>>(
        `/reviews/agents/${user.staff.id}/recent?limit=6`,
        { method: "GET" },
      ),
    ]);

    if (response.status !== "fulfilled") {
      throw response.reason;
    }

    const ratingSummary =
      ratingSummaryResponse.status === "fulfilled"
        ? ratingSummaryResponse.value.data ?? { average: 0, count: 0 }
        : { average: 0, count: 0 };
    const recentReviews =
      recentReviewsResponse.status === "fulfilled"
        ? recentReviewsResponse.value.data ?? []
        : [];

    return (
      <AgentPropertiesPage
        staff={user.staff}
        properties={response.value.data ?? []}
        pagination={response.value.pagination}
        searchParams={agentSearchParams}
        reviewSummary={ratingSummary}
        recentReviews={recentReviews}
      />
    );
  }

  notFound();
}
