// import Link from "next/link";

// import type { Property } from "@/lib/models";
// import type { StaffUser } from "@/features/auth/staff";

// import DeletePropertyButton from "@/features/dashboard/components/admin/properties/DeletePropertyButton";

// function formatPrice(price?: string | number) {
//   if (!price) return "N/A";

//   const num = typeof price === "string" ? parseFloat(price) : price;

//   return num.toLocaleString("tn-TN", {
//     style: "currency",
//     currency: "TND",
//     minimumFractionDigits: 0,
//     maximumFractionDigits: 0,
//   });
// }

// export default function AdminPropertiesPage({
//   staff,
//   properties,
// }: {
//   staff: StaffUser;
//   properties: Property[];
// }) {
//   return (
//     <section className="space-y-6">
//       <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
//         <div>
//           <h1 className="text-2xl font-bold">Properties</h1>
//           <p className="text-sm text-gray-600">
//             Manage all properties as {staff.first_name}.
//           </p>
//         </div>

//         <Link
//           href="/dashboard/properties/new"
//           className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90"
//         >
//           + Add Property
//         </Link>
//       </div>

//       <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
//         <table className="min-w-full text-sm">
//           <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
//             <tr>
//               <th className="px-6 py-4">Property</th>
//               <th className="px-6 py-4">Price</th>
//               <th className="px-6 py-4">Status</th>
//               <th className="px-6 py-4">Agent</th>
//               <th className="px-6 py-4 text-right">Actions</th>
//             </tr>
//           </thead>

//           <tbody>
//             {properties.length > 0 ? (
//               properties.map((property) => (
//                 <tr
//                   key={property.id}
//                   className="border-t border-gray-100 transition hover:bg-gray-50"
//                 >
//                   <td className="px-6 py-4">
//                     <div className="flex items-center gap-4">
//                       <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gray-200 text-xs text-gray-400">
//                         IMG
//                       </div>

//                       <div>
//                         <p className="font-semibold text-gray-900">
//                           {property.title}
//                         </p>
//                         <p className="text-xs text-gray-500">
//                           {property.type || "Unknown type"}
//                         </p>
//                       </div>
//                     </div>
//                   </td>

//                   <td className="px-6 py-4 font-semibold text-gray-900">
//                     {formatPrice(property.price)}
//                   </td>

//                   <td className="px-6 py-4">
//                     <StatusBadge status={property.status} />
//                   </td>

//                   <td className="px-6 py-4">
//                     {property.agent ? (
//                       <div className="flex items-center gap-2">
//                         <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-300 text-xs font-bold text-gray-600">
//                           {property.agent.first_name?.[0]}
//                           {property.agent.last_name?.[0]}
//                         </div>
//                         <span className="text-sm">
//                           {property.agent.first_name} {property.agent.last_name}
//                         </span>
//                       </div>
//                     ) : (
//                       <span className="text-sm text-gray-400">Unassigned</span>
//                     )}
//                   </td>

//                   <td className="px-6 py-4">
//                     <div className="flex justify-end gap-2">
//                       <Link
//                         href={`/dashboard/properties/${property.id}`}
//                         className="self-center-safe rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium hover:bg-gray-200"
//                       >
//                         View
//                       </Link>

//                       <Link
//                         href={`/dashboard/properties/${property.id}/edit`}
//                         className="self-center-safe rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-100"
//                       >
//                         Edit
//                       </Link>

//                       <DeletePropertyButton
//                         propertyId={property.id}
//                         variant="ghost"
//                       />
//                     </div>
//                   </td>
//                 </tr>
//               ))
//             ) : (
//               <tr>
//                 <td colSpan={5} className="px-6 py-10 text-center text-gray-500">
//                   No properties found.
//                 </td>
//               </tr>
//             )}
//           </tbody>
//         </table>
//       </div>
//     </section>
//   );
// }

// function StatusBadge({ status }: { status?: string | null }) {
//   const styles: Record<string, string> = {
//     AVAILABLE: "bg-green-100 text-green-700",
//     SOLD: "bg-gray-200 text-gray-600",
//     PENDING: "bg-yellow-100 text-yellow-700",
//     UNDER_OFFER: "bg-amber-100 text-amber-700",
//     RENTED: "bg-slate-200 text-slate-700",
//   };

//   return (
//     <span
//       className={`rounded-full px-2 py-1 text-xs font-semibold ${
//         styles[status || ""] || "bg-gray-100 text-gray-500"
//       }`}
//     >
//       {status || "Unknown"}
//     </span>
//   );
// }

import Link from "next/link";

import type { Pagination as PaginationType } from "@/lib/api/types";
import type { Property } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import { buildDashboardPropertyEditHref, buildDashboardPropertyHref } from "@/lib/propertyDashboard";

import DeletePropertyButton from "@/features/dashboard/components/admin/properties/DeletePropertyButton";
import RestorePropertyButton from "@/features/dashboard/components/admin/properties/RestorePropertyButton";
import AdminArchiveTabs from "@/features/dashboard/components/shared/archive/AdminArchiveTabs";
import Pagination from "@/components/Pagination";
import PerPageSelect from "@/components/PerPageSelect";

type PageSearchParams = Record<string, string | string[] | undefined>;
const PROPERTY_STATUSES = ["AVAILABLE", "UNDER_OFFER", "SOLD", "RENTED"] as const;
const PROPERTY_TYPES = ["APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL"] as const;
const PROPERTY_TRANSACTION_TYPES = ["SALE", "RENT"] as const;
const PROPERTY_GOUVERNORATES = [
  "ARIANA",
  "BEJA",
  "BEN_AROUS",
  "BIZERTE",
  "GABES",
  "GAFSA",
  "JENDOUBA",
  "KAIROUAN",
  "KASSERINE",
  "KEBILI",
  "KEF",
  "MAHDIA",
  "MANOUBA",
  "MEDENINE",
  "MONASTIR",
  "NABEUL",
  "SFAX",
  "SIDI_BOUZID",
  "SILIANA",
  "SOUSSE",
  "TATAOUINE",
  "TOZEUR",
  "TUNIS",
  "ZAGHOUAN",
] as const;

type ArchiveStatusFilter = "all" | "unarchived" | "archived";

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

// Builds preserved search params.
function buildPreservedSearchParams(
  searchParams: PageSearchParams,
  excludedKeys: string[] = [],
) {
  const excluded = new Set(excludedKeys);
  const preserved: Record<string, string> = {};

  for (const [key, value] of Object.entries(searchParams)) {
    if (excluded.has(key)) continue;
    if (value === undefined) continue;

    if (Array.isArray(value)) {
      const clean = String(value[0] || "").trim();
      if (clean) preserved[key] = clean;
      continue;
    }

    const clean = String(value).trim();
    if (clean) preserved[key] = clean;
  }

  return preserved;
}

// Normalizes archive status filter.
function normalizeArchiveStatusFilter(value: string): ArchiveStatusFilter {
  if (value === "all" || value === "archived" || value === "unarchived") return value;
  return "unarchived";
}

// Renders the admin properties page component.
export default function AdminPropertiesPage({
  staff,
  properties,
  pagination,
  searchParams,
}: {
  staff: StaffUser;
  properties: Property[];
  pagination: PaginationType;
  searchParams: PageSearchParams;
}) {
  const currentLimit = Number(
    getSingleSearchParam(searchParams, "limit", String(pagination.limit || 10)),
  );

  const currentSearch = getSingleSearchParam(searchParams, "search", "");
  const currentStatus = getSingleSearchParam(searchParams, "status", "");
  const currentType = getSingleSearchParam(searchParams, "type", "");
  const currentTransactionType = getSingleSearchParam(searchParams, "transaction_type", "");
  const rawArchiveStatus = getSingleSearchParam(searchParams, "archive_status", "");
  const currentArchiveStatus = normalizeArchiveStatusFilter(
    rawArchiveStatus,
  );
  const currentGouvernorate = getSingleSearchParam(searchParams, "gouvernorats", "");
  const currentMinPrice = getSingleSearchParam(searchParams, "min_price", "");
  const currentMaxPrice = getSingleSearchParam(searchParams, "max_price", "");
  const activeFilterCount = [
    currentSearch,
    currentStatus,
    currentType,
    currentTransactionType,
    rawArchiveStatus,
    currentGouvernorate,
    currentMinPrice,
    currentMaxPrice,
  ].filter((value) => Boolean(String(value || "").trim())).length;
  const preserveForPerPage = buildPreservedSearchParams(searchParams, ["page", "limit"]);

  return (
    <section className="max-w-full space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Properties</h1>
          <p className="text-sm text-gray-600">
            Manage all properties as {staff.first_name}.
          </p>
        </div>

        <Link
          href="/dashboard/properties/new"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90"
        >
          + Add Property
        </Link>
      </div>

      <AdminArchiveTabs
        basePath="/dashboard/properties"
        currentArchiveStatus={currentArchiveStatus}
        entityLabel="properties"
        preserveParams={{
          search: currentSearch || undefined,
          status: currentStatus || undefined,
          type: currentType || undefined,
          transaction_type: currentTransactionType || undefined,
          gouvernorats: currentGouvernorate || undefined,
          min_price: currentMinPrice || undefined,
          max_price: currentMaxPrice || undefined,
          limit: String(currentLimit),
        }}
      />

      <form
        action="/dashboard/properties"
        method="get"
        className="grid max-w-full grid-cols-1 gap-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4"
      >
        <input type="hidden" name="page" value="1" />
        <input type="hidden" name="limit" value={String(currentLimit)} />

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Search</span>
          <input
            type="text"
            name="search"
            defaultValue={currentSearch}
            placeholder="Title, address, type..."
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Status</span>
          <select
            name="status"
            defaultValue={currentStatus}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">All statuses</option>
            {PROPERTY_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Type</span>
          <select
            name="type"
            defaultValue={currentType}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">All types</option>
            {PROPERTY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Transaction</span>
          <select
            name="transaction_type"
            defaultValue={currentTransactionType}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">All transactions</option>
            {PROPERTY_TRANSACTION_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Archive Status</span>
          <select
            name="archive_status"
            defaultValue={currentArchiveStatus}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="all">All properties</option>
            <option value="unarchived">Unarchived</option>
            <option value="archived">Archived</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Gouvernorate</span>
          <select
            name="gouvernorats"
            defaultValue={currentGouvernorate}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">All gouvernorates</option>
            {PROPERTY_GOUVERNORATES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Min Price</span>
          <input
            type="number"
            name="min_price"
            defaultValue={currentMinPrice}
            min={0}
            placeholder="0"
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Max Price</span>
          <input
            type="number"
            name="max_price"
            defaultValue={currentMaxPrice}
            min={0}
            placeholder="2000000"
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          />
        </label>

        <div className="flex flex-wrap items-end gap-2 xl:col-span-4">
          <button
            type="submit"
            className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90"
          >
            Apply Filters
          </button>
          <Link
            href="/dashboard/properties"
            className="inline-flex h-11 items-center justify-center rounded-full border border-gray-300 bg-white px-6 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Reset
          </Link>
          <span className="text-xs text-gray-500">
            {activeFilterCount} active filter{activeFilterCount === 1 ? "" : "s"}
          </span>
        </div>
      </form>

      <div className="flex flex-col gap-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {pagination.total} properties found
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
            preserveParams={buildPreservedSearchParams(preserveForPerPage, ["search"])}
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
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Agent</th>
                <th className="px-6 py-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>

            <tbody>
              {properties.length > 0 ? (
                properties.map((property) => {
                  const isArchived = Boolean(property.deleted_at);
                  return (
                  <tr key={property.id} className="border-t border-gray-100 transition hover:bg-gray-50">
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
                            {property.type || "Unknown type"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 font-semibold text-gray-900">
                      {formatPrice(property.price)}
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={property.status} />
                    </td>

                    <td className="px-6 py-4">
                      {property.agent ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-300 text-xs font-bold text-gray-600">
                            {property.agent.first_name?.[0]}
                            {property.agent.last_name?.[0]}
                          </div>
                          <span className="truncate text-sm">
                            {property.agent.first_name} {property.agent.last_name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400">Unassigned</span>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                        <Link
                          href={buildDashboardPropertyHref(property.id)}
                          className="inline-flex h-10 items-center justify-center rounded-lg bg-gray-100 px-3 text-xs font-medium hover:bg-gray-200"
                        >
                          View
                        </Link>

                        <Link
                          href={buildDashboardPropertyEditHref(property.id)}
                          prefetch={false}
                          className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-50 px-3 text-xs font-medium text-blue-600 hover:bg-blue-100"
                        >
                          Edit
                        </Link>

                        {isArchived ? (
                          <RestorePropertyButton propertyId={property.id} />
                        ) : (
                          <DeletePropertyButton
                            propertyId={property.id}
                            variant="ghost"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">
                    No properties found.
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
