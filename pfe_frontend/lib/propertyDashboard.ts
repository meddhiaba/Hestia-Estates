// Single source of truth for dashboard property routes used by list/detail actions.
// Keep edit links generated from here to avoid href drift and recurring 404 regressions.
export function buildDashboardPropertyHref(propertyId: string, suffix = "") {
  return `/dashboard/properties/${String(propertyId).trim()}${suffix}`;
}

// Builds dashboard property edit href.
export function buildDashboardPropertyEditHref(propertyId: string) {
  return buildDashboardPropertyHref(propertyId, "/edit");
}

// Builds admin property lookup query.
export function buildAdminPropertyLookupQuery(propertyId: string) {
  const query = new URLSearchParams({
    ids: String(propertyId).trim(),
    limit: "1",
    archive_status: "all",
  });

  return query.toString();
}
