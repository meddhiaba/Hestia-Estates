import { redirect } from "next/navigation";

type SearchParams = Record<string, string | string[] | undefined>;

// Normalizes single.
function normalizeSingle(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] || "";
  return String(value || "").trim();
}

// Renders the legacy feedback route component.
export default async function LegacyFeedbackRoute({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  // Handles resolved search.
  const resolvedSearch = (await searchParams) || {};
  const query = new URLSearchParams();

  const appointmentId = normalizeSingle(resolvedSearch.appointmentId);
  const propertyId = normalizeSingle(resolvedSearch.propertyId);

  if (appointmentId) query.set("appointmentId", appointmentId);
  if (propertyId) query.set("propertyId", propertyId);

  const qs = query.toString();
  redirect(`/client-portal/dashboard${qs ? `?${qs}` : ""}#feedback`);
}
