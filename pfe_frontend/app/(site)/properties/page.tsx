import type { Metadata } from "next";
import Link from "next/link";

import Pagination from "@/components/Pagination";
import { buttonStyles } from "@/components/ui/Button";
import { PriceRangeFilter } from "@/features/properties";
import { PropertyCard } from "@/features/properties";
import { CompareButton } from "@/features/compare";
import { GovernorateChipsInput } from "@/features/properties";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import { getFavoritePropertyIds } from "@/features/favorites/server";
import { buildQuery } from "@/lib/format";
import type { Property, PropertyGouvernorate, PropertyStatus, PropertyTransactionType, PropertyType } from "@/lib/models";
import { gouvernorateLabel, propertyStatusLabel } from "@/lib/labels";
import { googleMapsSearchUrl, propertyMapQuery } from "@/lib/maps";

export const metadata: Metadata = {
  title: "Properties",
  description: "Browse premium listings, filter by your criteria, and compare opportunities with Hestia Estate.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

const gouvernorates = Object.keys(gouvernorateLabel) as PropertyGouvernorate[];
const publicPropertyStatuses: PropertyStatus[] = ["AVAILABLE", "UNDER_OFFER"];

// Handles as string.
function asString(v: string | string[] | undefined) {
  if (Array.isArray(v)) return v[0];
  return v;
}

// Handles round down.
function roundDown(value: number, step: number) {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return value;
  return Math.floor(value / step) * step;
}

// Handles round up.
function roundUp(value: number, step: number) {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return value;
  return Math.ceil(value / step) * step;
}

// Handles compute price step.
function computePriceStep(min: number, max: number) {
  const span = Math.max(0, max - min);
  if (span <= 50_000) return 500;
  if (span <= 250_000) return 2_500;
  if (span <= 1_000_000) return 5_000;
  if (span <= 3_000_000) return 10_000;
  if (span <= 8_000_000) return 25_000;
  return 50_000;
}

// Renders the properties page component.
export default async function PropertiesPage({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const sp = await searchParams;

  const page = asString(sp.page) || "1";
  const limit = asString(sp.limit) || "12";
  const search = asString(sp.search) || "";
  // Handles status.
  const status = (asString(sp.status) || "") as PropertyStatus | "";
  // Handles transaction type.
  const transaction_type = (asString(sp.transaction_type) || "") as PropertyTransactionType | "";
  // Handles type.
  const type = (asString(sp.type) || "") as PropertyType | "";
  const gouvernorats = asString(sp.gouvernorats) || "";
  const min_price = asString(sp.min_price) || "";
  const max_price = asString(sp.max_price) || "";
  const min_surface = asString(sp.min_surface) || "";
  const max_surface = asString(sp.max_surface) || "";
  const sort_by = asString(sp.sort_by) || "created_at";
  const sort_order = asString(sp.sort_order) || "desc";

  const qs = buildQuery({
    page,
    limit,
    search,
    status: status || null,
    transaction_type: transaction_type || null,
    type: type || null,
    gouvernorats: gouvernorats || null,
    min_price: min_price || null,
    max_price: max_price || null,
    min_surface: min_surface || null,
    max_surface: max_surface || null,
    sort_by,
    sort_order,
  });

  const minPriceNumber = min_price ? Number(min_price) : NaN;
  const maxPriceNumber = max_price ? Number(max_price) : NaN;

  const rangeQs = buildQuery({
    search,
    status: status || null,
    transaction_type: transaction_type || null,
    type: type || null,
    gouvernorats: gouvernorats || null,
    min_surface: min_surface || null,
    max_surface: max_surface || null,
  });

  let dynamicMinLimit = 0;
  let dynamicMaxLimit = 2_000_000;
  let dynamicStep = 5_000;
  try {
    const rangeRes = await apiFetchServer<{ success: true; data: { min: number | null; max: number | null } }>(
      `/properties/price-range${rangeQs}`
    );
    const minFromApi = Number(rangeRes.data?.min);
    const maxFromApi = Number(rangeRes.data?.max);
    const hasRange = Number.isFinite(minFromApi) && Number.isFinite(maxFromApi);

    if (hasRange) {
      const baseStep = computePriceStep(minFromApi, maxFromApi);
      dynamicStep = baseStep;
      dynamicMinLimit = Math.max(0, roundDown(minFromApi, baseStep));
      dynamicMaxLimit = Math.max(dynamicMinLimit + baseStep, roundUp(maxFromApi, baseStep));
    }
  } catch {
    dynamicMinLimit = 0;
    dynamicMaxLimit = 2_000_000;
    dynamicStep = 5_000;
  }

  let res: ApiListSuccess<Property> | null = null;
  let errorMessage: string | null = null;
  try {
    res = await apiFetchServer<ApiListSuccess<Property>>(`/properties${qs}`);
  } 
  catch (e) {
    console.error("[PropertiesPage] Failed to load properties", e);
    errorMessage = "We could not load properties right now. Please try again in a moment.";
  }
  const favoritePropertyIds = await getFavoritePropertyIds();

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-12">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Hestia Estate Collection</p>
          <h1 className="font-heading text-4xl tracking-tight text-foreground">Properties</h1>
          <p className="text-sm text-muted">Refine by location, type, budget, and listing status.</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr] 2xl:grid-cols-[380px_1fr]">
        <aside className="rounded-3xl border border-border bg-surface/95 p-5 shadow-sm backdrop-blur lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 text-sm font-semibold">
              <i className="fa-solid fa-sliders text-brand" aria-hidden="true" />
              Refine search
            </div>
            <Link className="text-sm font-medium text-brand hover:underline" href="/properties">
              Clear
            </Link>
          </div>
          <form method="get" className="mt-4 grid gap-4">
            <label className="grid gap-1">
              <span className="text-sm text-muted">Search</span>
              <input
                name="search"
                defaultValue={search}
                placeholder="Keyword, neighborhood, address..."
                className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <label className="grid gap-1">
                <span className="text-sm text-muted">Status</span>
                <select
                  name="status"
                  defaultValue={status}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                >
                  <option value="">All</option>
                  {publicPropertyStatuses.map((statusKey) => (
                    <option key={statusKey} value={statusKey}>
                      {propertyStatusLabel[statusKey]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-sm text-muted">Transaction</span>
                <select
                  name="transaction_type"
                  defaultValue={transaction_type}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                >
                  <option value="">All</option>
                  <option value="SALE">Sale</option>
                  <option value="RENT">Rent</option>
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-sm text-muted">Type</span>
                <select
                  name="type"
                  defaultValue={type}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                >
                  <option value="">All</option>
                  <option value="APARTMENT">Apartment</option>
                  <option value="HOUSE">House</option>
                  <option value="VILLA">Villa</option>
                  <option value="LAND">Land</option>
                  <option value="COMMERCIAL">Commercial</option>
                </select>
              </label>
            </div>

            <label className="grid gap-1">
              <span className="text-sm text-muted">Governorate</span>
              <GovernorateChipsInput
                name="gouvernorats"
                initialValue={gouvernorats}
                options={gouvernorates.map((code) => ({
                  code,
                  label: gouvernorateLabel[code],
                }))}
              />
            </label>

            <PriceRangeFilter
              key={`${min_price || ""}:${max_price || ""}`}
              minLimit={dynamicMinLimit}
              maxLimit={dynamicMaxLimit}
              step={dynamicStep}
              initialMin={Number.isFinite(minPriceNumber) ? minPriceNumber : null}
              initialMax={Number.isFinite(maxPriceNumber) ? maxPriceNumber : null}
            />

            <div className="grid gap-2">
              <div className="text-sm text-muted">Surface (m²)</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  name="min_surface"
                  min={0}
                  placeholder="Min"
                  defaultValue={min_surface}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                />
                <input
                  type="number"
                  name="max_surface"
                  min={0}
                  placeholder="Max"
                  defaultValue={max_surface}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                />
              </div>
            </div>

            <label className="grid gap-1">
              <span className="text-sm text-muted">Per page</span>
              <select
                name="limit"
                defaultValue={limit}
                className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
              >
                <option value="12">12</option>
                <option value="24">24</option>
                <option value="50">50</option>
              </select>
            </label>

            <input type="hidden" name="page" value="1" />

            <button className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md active:translate-y-0">
              Show Results <i className="fa-solid fa-sliders" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-border bg-surface-2 p-4 text-sm text-muted">
            <div className="inline-flex items-center gap-2 font-semibold text-foreground">
              <i className="fa-solid fa-arrow-down-wide-short text-brand-2" aria-hidden="true" /> Sort
            </div>
            <form method="get" className="mt-3 grid gap-3">
              <input type="hidden" name="search" value={search} />
              <input type="hidden" name="status" value={status} />
              <input type="hidden" name="transaction_type" value={transaction_type} />
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="gouvernorats" value={gouvernorats} />
              <input type="hidden" name="min_price" value={min_price} />
              <input type="hidden" name="max_price" value={max_price} />
              <input type="hidden" name="min_surface" value={min_surface} />
              <input type="hidden" name="max_surface" value={max_surface} />
              <input type="hidden" name="limit" value={limit} />
              <input type="hidden" name="page" value="1" />
              <div className="grid grid-cols-2 gap-3">
                <select
                  name="sort_by"
                  defaultValue={sort_by}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                >
                  <option value="created_at">Date</option>
                  <option value="price">Price</option>
                  <option value="surface">Area</option>
                  <option value="title">Title</option>
                </select>
                <select
                  name="sort_order"
                  defaultValue={sort_order}
                  className="h-11 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40"
                >
                  <option value="desc">Desc</option>
                  <option value="asc">Asc</option>
                </select>
              </div>
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md active:translate-y-0">
                Apply Sort <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </button>
            </form>
          </div>
        </aside>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted">
              Showing{" "}
              <span className="font-medium text-foreground">
                {res
                  ? `${Math.min(((res.pagination.page - 1) * res.pagination.limit) + 1, res.pagination.total)}-${Math.min(
                      (res.pagination.page - 1) * res.pagination.limit + res.data.length,
                      res.pagination.total,
                    )}`
                  : "0"}
              </span>{" "}
              of <span className="font-medium text-foreground">{res?.pagination.total ?? "N/A"}</span>
              <span className="text-muted"> (per page: {limit})</span>
            </div>
          </div>

          {res ? <Pagination basePath="/properties" searchParams={sp} pagination={res.pagination} /> : null}

          {errorMessage ? (
            <div className="rounded-3xl border border-border bg-surface p-8">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              </div>
              <div className="mt-4 text-center text-lg font-semibold">We could not load the property collection</div>
              <div className="mt-2 text-center text-sm text-muted">
                {errorMessage}
              </div>
              <div className="mt-6 flex justify-center">
                <Link
                  href={`/properties${qs}`}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md active:translate-y-0"
                >
                  Retry <i className="fa-solid fa-rotate-right" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : (res?.data.length ?? 0) === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand">
                <i className="fa-solid fa-house-circle-xmark" aria-hidden="true" />
              </div>
              <div className="mt-4 text-lg font-semibold">No matching properties found</div>
              <div className="mt-1 text-sm text-muted">Try widening your filters to view more options.</div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {res!.data.map((p) => {
                const q = propertyMapQuery(p);
                const mapHref = q ? googleMapsSearchUrl(q) : null;
                return (
                  <div key={p.id} className="grid gap-3">
                    <PropertyCard property={p} isFavorite={favoritePropertyIds.has(p.id)} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <CompareButton
                        propertyId={p.id}
                        showLabel
                        className={buttonStyles({ variant: "secondary", size: "md", className: "rounded-2xl" })}
                      />
                      {mapHref ? (
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonStyles({ variant: "secondary", size: "md", className: "rounded-2xl" })}
                        >
                          <i className="fa-solid fa-map-location-dot text-brand-2" aria-hidden="true" />
                          View Map
                        </a>
                      ) : (
                        <div className="flex h-11 items-center justify-center rounded-2xl border border-border bg-surface px-4 text-sm font-medium text-muted">
                          Location unavailable
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {res ? <Pagination basePath="/properties" searchParams={sp} pagination={res.pagination} /> : null}
        </section>
      </div>
    </div>
  );
}

