import Link from "next/link";
import { redirect } from "next/navigation";

import { PropertyCard } from "@/features/properties";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import { requireDashboardUser } from "@/features/auth/dashboard";
import type { ClientDashboardData } from "@/lib/models";

// Returns saved properties.
async function getSavedProperties(limit = 24) {
  try {
    const response = await apiFetchServer<ApiItemSuccess<ClientDashboardData>>(
      `/client-portal/dashboard?limit=${limit}`,
      { method: "GET" },
    );
    return response.data?.favorites || [];
  } catch {
    return [];
  }
}

// Renders the saved properties page component.
export default async function SavedPropertiesPage() {
  const user = await requireDashboardUser("/dashboard/saved-properties");

  if (user.kind !== "CLIENT") {
    redirect("/dashboard");
  }

  const properties = await getSavedProperties();

  return (
    <section className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Saved Properties</h1>
        <p className="mt-2 text-sm text-muted">
          Review your saved listings and open each property to book a visit or continue comparison.
        </p>
      </div>

      {properties.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {properties.map((property) => (
            <PropertyCard key={property.id} property={property} isFavorite refreshOnUnfavorite />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center shadow-sm">
          <p className="text-base font-medium text-foreground">You do not have saved properties yet.</p>
          <p className="mt-2 text-sm text-muted">Browse listings and save favorites to build your shortlist.</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/properties"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
            >
              Browse properties
            </Link>
            <Link
              href="/compare"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:border-brand/30 hover:text-brand"
            >
              Open compare tool
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
