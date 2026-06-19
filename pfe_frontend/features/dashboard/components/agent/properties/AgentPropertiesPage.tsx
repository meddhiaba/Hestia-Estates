import Link from "next/link";

import type { Pagination as PaginationType } from "@/lib/api/types";
import type { Property } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";

import Pagination from "@/components/Pagination";
import PerPageSelect from "@/components/PerPageSelect";

type PageSearchParams = Record<string, string | string[] | undefined>;
type SortField = "created_at" | "price" | "surface" | "title";
type SortOrder = "asc" | "desc";
type AgentReviewSummary = {
  average: number;
  count: number;
};
type AgentRecentReview = {
  id: string;
  score: number;
  comment?: string | null;
  updated_at: string;
  client?: {
    first_name?: string;
    last_name?: string;
  } | null;
  appointment?: {
    property?: {
      title?: string;
    } | null;
  } | null;
};

// Formats price.
function formatPrice(price?: string | number | null) {
  if (price === undefined || price === null || price === "") return "N/A";

  const num = typeof price === "string" ? parseFloat(price) : price;

  if (!Number.isFinite(num)) return "N/A";

  return num.toLocaleString("tn-TN", {
    style: "currency",
    currency: "TND",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

// Returns single search param.
function getSingleSearchParam(
  searchParams: PageSearchParams,
  key: string,
  fallback = "",
) {
  const value = searchParams[key];

  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }

  return value ?? fallback;
}

// Builds property href.
function buildPropertyHref(propertyId: string, suffix = "") {
  return `/dashboard/properties/${String(propertyId).trim()}${suffix}`;
}

// Normalizes sort field.
function normalizeSortField(value: string): SortField {
  const allowed: SortField[] = ["created_at", "price", "surface", "title"];
  return allowed.includes(value as SortField) ? (value as SortField) : "created_at";
}

// Normalizes sort order.
function normalizeSortOrder(value: string): SortOrder {
  return value === "asc" || value === "desc" ? value : "desc";
}

// Formats review date.
function formatReviewDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Handles full name.
function fullName(firstName?: string, lastName?: string) {
  const value = `${firstName || ""} ${lastName || ""}`.trim();
  return value || "Client";
}

// Renders the agent properties page component.
export default function AgentPropertiesPage({
  staff,
  properties,
  pagination,
  searchParams,
  reviewSummary,
  recentReviews,
}: {
  staff: StaffUser;
  properties: Property[];
  pagination: PaginationType;
  searchParams: PageSearchParams;
  reviewSummary: AgentReviewSummary;
  recentReviews: AgentRecentReview[];
}) {
  const parsedLimit = Number(
    getSingleSearchParam(searchParams, "limit", String(pagination.limit || 10)),
  );
  const currentLimit = [5, 10, 20, 50].includes(parsedLimit) ? parsedLimit : 10;
  const currentSearch = getSingleSearchParam(searchParams, "search", "");
  const currentStatus = getSingleSearchParam(searchParams, "status", "");
  const currentType = getSingleSearchParam(searchParams, "type", "");
  const currentTransactionType = getSingleSearchParam(searchParams, "transaction_type", "");
  const currentSortBy = normalizeSortField(getSingleSearchParam(searchParams, "sort_by", "created_at"));
  const currentSortOrder = normalizeSortOrder(getSingleSearchParam(searchParams, "sort_order", "desc"));

  const clearFiltersQuery = new URLSearchParams({
    page: "1",
    limit: String(currentLimit),
  });
  if (currentSearch.trim()) clearFiltersQuery.set("search", currentSearch.trim());
  const clearFiltersHref = `/dashboard/properties?${clearFiltersQuery.toString()}`;

  const roundedAverage = Number.isFinite(reviewSummary.average)
    ? reviewSummary.average.toFixed(1)
    : "0.0";

  return (
    <section className="max-w-full space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">My Properties</h1>
          <p className="text-sm text-gray-600">
            Properties assigned to agent {staff.first_name}.
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Client Feedback</h2>
              <p className="text-sm text-gray-500">Your average score and latest client reviews.</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">{roundedAverage}</div>
              <div className="text-xs uppercase tracking-wide text-gray-500">
                {reviewSummary.count} review{reviewSummary.count === 1 ? "" : "s"}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1 text-amber-500">
            {Array.from({ length: 5 }).map((_, index) => {
              const filled = index < Math.round(reviewSummary.average || 0);
              return (
                <i
                  key={`rating-star-${index}`}
                  className={`${filled ? "fa-solid" : "fa-regular"} fa-star`}
                  aria-hidden="true"
                />
              );
            })}
          </div>

          <div className="mt-4 space-y-3">
            {recentReviews.length > 0 ? (
              recentReviews.map((review) => (
                <div key={review.id} className="rounded-2xl border border-gray-100 bg-gray-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-gray-900">
                      {fullName(review.client?.first_name, review.client?.last_name)}
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-semibold text-amber-600">
                      <i className="fa-solid fa-star" aria-hidden="true" /> {review.score}/5
                    </div>
                  </div>

                  <p className="mt-1 text-sm text-gray-600">
                    {review.comment?.trim() || "No written comment provided."}
                  </p>
                  <div className="mt-2 text-xs text-gray-500">
                    {review.appointment?.property?.title || "Property visit"} • {formatReviewDate(review.updated_at)}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
                No client reviews yet.
              </div>
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Search, Filter & Sort</h2>
          <p className="mt-1 text-sm text-gray-500">
            Find properties faster and control the listing order.
          </p>

          <form action="/dashboard/properties" method="get" className="mt-4 space-y-3">
            <input type="hidden" name="page" value="1" />
            <input type="hidden" name="limit" value={String(currentLimit)} />
            <input type="hidden" name="status" value={currentStatus} />
            <input type="hidden" name="type" value={currentType} />
            <input type="hidden" name="transaction_type" value={currentTransactionType} />
            <input type="hidden" name="sort_by" value={currentSortBy} />
            <input type="hidden" name="sort_order" value={currentSortOrder} />

            <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500" htmlFor="property-search">
              Search
            </label>
            <div className="relative">
              <i
                className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                id="property-search"
                name="search"
                defaultValue={currentSearch}
                placeholder="Search by title, address, or description"
                className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-3 text-sm text-gray-900 shadow-sm outline-none transition focus:border-brand/40 focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
            >
              Search
            </button>
          </form>
        </article>
      </div>

      <form
        action="/dashboard/properties"
        method="get"
        className="grid gap-3 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-6"
      >
        <input type="hidden" name="page" value="1" />
        <input type="hidden" name="limit" value={String(currentLimit)} />
        <input type="hidden" name="search" value={currentSearch} />

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Status</span>
          <select
            name="status"
            defaultValue={currentStatus}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-brand/40"
          >
            <option value="">All</option>
            <option value="AVAILABLE">Available</option>
            <option value="UNDER_OFFER">Under offer</option>
            <option value="SOLD">Sold</option>
            <option value="RENTED">Rented</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Type</span>
          <select
            name="type"
            defaultValue={currentType}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-brand/40"
          >
            <option value="">All</option>
            <option value="APARTMENT">Apartment</option>
            <option value="HOUSE">House</option>
            <option value="VILLA">Villa</option>
            <option value="LAND">Land</option>
            <option value="COMMERCIAL">Commercial</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Offer</span>
          <select
            name="transaction_type"
            defaultValue={currentTransactionType}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-brand/40"
          >
            <option value="">All</option>
            <option value="SALE">Sale</option>
            <option value="RENT">Rent</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sort by</span>
          <select
            name="sort_by"
            defaultValue={currentSortBy}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-brand/40"
          >
            <option value="created_at">Created date</option>
            <option value="price">Price</option>
            <option value="surface">Surface</option>
            <option value="title">Title</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Order</span>
          <select
            name="sort_order"
            defaultValue={currentSortOrder}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-brand/40"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
          >
            Apply
          </button>
          <Link
            href={clearFiltersHref}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            Clear
          </Link>
        </div>
      </form>

      <div className="flex flex-col gap-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {pagination.total} assigned properties found
          </p>
          <p className="text-xs text-gray-500">
            Page {pagination.page} of {pagination.totalPages || 1}
          </p>
        </div>

        <div className="[&_form]:justify-end [&_label]:text-gray-600 [&_select]:rounded-xl [&_select]:border-gray-200 [&_select]:bg-white [&_select]:shadow-sm">
          <PerPageSelect
            actionPath="/dashboard/properties"
            currentLimit={currentLimit}
            currentSearch={currentSearch}
            searchParamName="search"
            preserveParams={{
              status: currentStatus,
              type: currentType,
              transaction_type: currentTransactionType,
              sort_by: currentSortBy,
              sort_order: currentSortOrder,
            }}
            options={[5, 10, 20, 50]}
          />
        </div>
      </div>

      <div className="max-w-full rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-4">Property</th>
                <th className="px-6 py-4">Offer</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>

            <tbody>
              {properties.length > 0 ? (
                properties.map((property) => (
                  <tr
                    key={property.id}
                    className="border-t border-gray-100 transition hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 text-xs text-gray-400">
                          IMG
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-gray-900">
                            {property.title}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {property.address || "No address"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">{property.transaction_type || "N/A"}</td>
                    <td className="px-6 py-4">{property.type || "N/A"}</td>

                    <td className="px-6 py-4 font-semibold text-gray-900">
                      {formatPrice(property.price)}
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={property.status} />
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={buildPropertyHref(property.id)}
                          className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium hover:bg-gray-200"
                        >
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-gray-500">
                    No assigned properties found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="[&>div]:rounded-3xl [&>div]:border-gray-200 [&>div]:bg-white [&>div]:shadow-sm [&_a]:rounded-xl">
        <Pagination
          basePath="/dashboard/properties"
          searchParams={searchParams}
          pagination={pagination}
        />
      </div>
    </section>
  );
}

// Renders the status badge component.
function StatusBadge({ status }: { status?: string | null }) {
  const styles: Record<string, string> = {
    AVAILABLE: "bg-green-100 text-green-700",
    SOLD: "bg-gray-200 text-gray-600",
    PENDING: "bg-yellow-100 text-yellow-700",
    UNDER_OFFER: "bg-amber-100 text-amber-700",
    RENTED: "bg-slate-200 text-slate-700",
  };

  return (
    <span
      className={`rounded-full px-2 py-1 text-xs font-semibold ${
        styles[status || ""] || "bg-gray-100 text-gray-500"
      }`}
    >
      {status || "Unknown"}
    </span>
  );
}
