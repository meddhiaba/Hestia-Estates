import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";

import { AdminClientsPage } from "@/features/dashboard";

type PageSearchParams = Record<string, string | string[] | undefined>;

type AdminClientRow = {
  id: string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
  telegram_id?: string | null;
  created_at?: string;
  deleted_at?: string | null;
  _count?: {
    appointments: number;
    conversations: number;
  };
};

const ALLOWED_QUERY_KEYS = new Set([
  "page",
  "limit",
  "search",
  "archive_status",
  "has_email",
  "has_phone",
  "has_telegram",
  "sort_by",
  "sort_order",
]);

// Builds clients query.
function buildClientsQuery(searchParams: PageSearchParams) {
  const qs = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (!ALLOWED_QUERY_KEYS.has(key)) continue;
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

// Renders the dashboard clients page component.
export default async function DashboardClientsPage({
  searchParams,
}: {
  searchParams?: PageSearchParams | Promise<PageSearchParams>;
}) {
  const resolvedSearchParams = await Promise.resolve(searchParams ?? {});
  const user = await requireDashboardUser("/dashboard/clients");

  if (user.kind === "CLIENT") notFound();
  if (user.staff.role !== "ADMIN") notFound();

  const queryString = buildClientsQuery(resolvedSearchParams);

  const response = await apiFetchServer<ApiListSuccess<AdminClientRow>>(`/clients${queryString}`, {
    method: "GET",
  });

  return (
    <AdminClientsPage
      staff={user.staff}
      clients={response.data ?? []}
      pagination={response.pagination}
      searchParams={resolvedSearchParams}
    />
  );
}
