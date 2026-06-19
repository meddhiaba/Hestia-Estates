import type { Pagination as PaginationType } from "@/lib/api/types";
import type { StaffUser } from "@/features/auth/staff";

import Pagination from "@/components/Pagination";
import PerPageSelect from "@/components/PerPageSelect";
import { composeEmailHref } from "@/lib/email";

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

// Returns single search param.
function getSingleSearchParam(searchParams: PageSearchParams, key: string, fallback = "") {
  const value = searchParams[key];
  if (Array.isArray(value)) return value[0] ?? fallback;
  return value ?? fallback;
}

// Formats date.
function formatDate(value?: string) {
  if (!value) return "N/A";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Renders the admin clients page component.
export default function AdminClientsPage({
  staff,
  clients,
  pagination,
  searchParams,
}: {
  staff: StaffUser;
  clients: AdminClientRow[];
  pagination: PaginationType;
  searchParams: PageSearchParams;
}) {
  const currentLimit = Number(getSingleSearchParam(searchParams, "limit", String(pagination.limit || 10)));
  const currentSearch = getSingleSearchParam(searchParams, "search", "");
  const currentArchiveStatus = getSingleSearchParam(searchParams, "archive_status", "unarchived");
  const currentHasEmail = getSingleSearchParam(searchParams, "has_email", "");
  const currentHasPhone = getSingleSearchParam(searchParams, "has_phone", "");
  const currentHasTelegram = getSingleSearchParam(searchParams, "has_telegram", "");
  const currentSortBy = getSingleSearchParam(searchParams, "sort_by", "created_at");
  const currentSortOrder = getSingleSearchParam(searchParams, "sort_order", "desc");

  return (
    <section className="max-w-full space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          <p className="text-sm text-gray-600">View and manage all clients as {staff.first_name}.</p>
        </div>
      </div>

      <form
        action="/dashboard/clients"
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
            placeholder="Name, email, phone..."
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Archive</span>
          <select
            name="archive_status"
            defaultValue={currentArchiveStatus}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="unarchived">Unarchived</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Has Email</span>
          <select
            name="has_email"
            defaultValue={currentHasEmail}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">Any</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Has Phone</span>
          <select
            name="has_phone"
            defaultValue={currentHasPhone}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">Any</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Has Telegram</span>
          <select
            name="has_telegram"
            defaultValue={currentHasTelegram}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="">Any</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Sort by</span>
          <select
            name="sort_by"
            defaultValue={currentSortBy}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="created_at">Created at</option>
            <option value="first_name">First name</option>
            <option value="last_name">Last name</option>
            <option value="email">Email</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-gray-700">Order</span>
          <select
            name="sort_order"
            defaultValue={currentSortOrder}
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-brand"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>

        <div className="flex flex-wrap items-end gap-2 xl:col-span-4">
          <button
            type="submit"
            className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90"
          >
            Apply Filters
          </button>
          <a
            href="/dashboard/clients"
            className="inline-flex h-11 items-center justify-center rounded-full border border-gray-300 bg-white px-6 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Reset
          </a>
        </div>
      </form>

      <div className="flex flex-col gap-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">{pagination.total} clients found</p>
          <p className="text-xs text-gray-500">
            Page {pagination.page} of {pagination.totalPages || 1}
          </p>
        </div>

        <div className="[&_form]:justify-end [&_label]:text-gray-600 [&_select]:rounded-xl [&_select]:border-gray-200 [&_select]:bg-white [&_select]:shadow-sm">
          <PerPageSelect
            actionPath="/dashboard/clients"
            currentLimit={currentLimit}
            currentSearch={currentSearch}
            searchParamName="search"
            preserveParams={{
              archive_status: currentArchiveStatus || undefined,
              has_email: currentHasEmail || undefined,
              has_phone: currentHasPhone || undefined,
              has_telegram: currentHasTelegram || undefined,
              sort_by: currentSortBy || undefined,
              sort_order: currentSortOrder || undefined,
            }}
            options={[5, 10, 20, 50]}
          />
        </div>
      </div>

      <div className="max-w-full rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-4">Client</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Telegram</th>
                <th className="px-6 py-4">Activity</th>
                <th className="px-6 py-4">Created</th>
              </tr>
            </thead>
            <tbody>
              {clients.length > 0 ? (
                clients.map((client) => (
                  <tr key={client.id} className="border-t border-gray-100 transition hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900">
                        {client.first_name} {client.last_name}
                      </div>
                      <div className="text-xs text-gray-500">ID: {client.id.slice(0, 8)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="text-gray-900">
                          {client.email ? (
                            <a
                              href={composeEmailHref({
                                to: client.email,
                                subject: "Hestia client follow-up",
                                body: `Hello ${client.first_name},\n\n`,
                                preferGmail: true,
                              })}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline"
                            >
                              {client.email}
                            </a>
                          ) : (
                            <span className="text-gray-400">No email</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500">
                          {client.phone ? (
                            <a href={`tel:${client.phone}`} className="hover:underline">
                              {client.phone}
                            </a>
                          ) : (
                            "No phone"
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-700">{client.telegram_id || "N/A"}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-foreground/5 px-2 py-1 text-xs text-foreground">
                          {client._count?.appointments ?? 0} appointments
                        </span>
                        <span className="rounded-full bg-foreground/5 px-2 py-1 text-xs text-foreground">
                          {client._count?.conversations ?? 0} conversations
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-700">{formatDate(client.created_at)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">
                    No clients found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="[&>div]:rounded-3xl [&>div]:border-gray-200 [&>div]:bg-white [&>div]:shadow-sm [&_a]:rounded-xl">
        <Pagination
          basePath="/dashboard/clients"
          searchParams={searchParams}
          pagination={pagination}
        />
      </div>
    </section>
  );
}
