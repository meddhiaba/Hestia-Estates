import Link from "next/link";

import Pagination from "@/components/Pagination";
import { AdminAuditFilters } from "@/features/dashboard";
import { AuditTable } from "@/features/dashboard";
import { fetchAuditLogs, type AuditLogItem } from "@/lib/api/audit-logs";
import { toDisplayError } from "@/lib/api/error-display";
import type { Pagination as PaginationMeta } from "@/lib/api/types";

type PageSearchParams = {
  search?: string;
  action?: string;
  target_resource?: string;
  severity?: string;
  actor_type?: string;
  from_date?: string;
  to_date?: string;
  page?: string;
  limit?: string;
};

type PageProps = {
  searchParams: Promise<PageSearchParams>;
};

// Returns single value.
function getSingleValue(value: string | undefined) {
  return String(value || "").trim();
}

// Formats words.
function formatWords(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// Formats date time.
function formatDateTime(value: string | null) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

// Returns most common resource.
function getMostCommonResource(items: AuditLogItem[]) {
  if (items.length === 0) return { resource: "-", count: 0 };

  const counts = new Map<string, number>();

  for (const item of items) {
    const key = item.target_resource || "UNKNOWN";
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  let winner = "-";
  let max = 0;

  for (const [resource, count] of counts.entries()) {
    if (count > max) {
      winner = resource;
      max = count;
    }
  }

  return { resource: winner, count: max };
}

// Builds reset href.
function buildResetHref(limit: number) {
  const query = new URLSearchParams({
    page: "1",
    limit: String(limit),
  });

  return `/dashboard/audit?${query.toString()}`;
}

// Renders the audit page component.
export default async function AuditPage({ searchParams }: PageProps) {
  const params = await searchParams;

  const search = getSingleValue(params.search);
  const action = getSingleValue(params.action);
  const targetResource = getSingleValue(params.target_resource);
  const severity = getSingleValue(params.severity);
  const actorType = getSingleValue(params.actor_type);
  const fromDate = getSingleValue(params.from_date);
  const toDate = getSingleValue(params.to_date);

  const page = Math.max(1, Number.parseInt(String(params.page || "1"), 10) || 1);
  const perPageOptions = [5, 10, 20, 50, 100];
  const requestedLimit = Number.parseInt(String(params.limit || "10"), 10);
  const limit = perPageOptions.includes(requestedLimit) ? requestedLimit : 10;

  let auditLogs: AuditLogItem[] = [];
  let pagination: PaginationMeta = {
    total: 0,
    page,
    limit,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: page > 1,
  };
  let errorMessage: string | null = null;
  let errorDetails: string[] = [];

  try {
    const response = await fetchAuditLogs({
      search,
      action,
      target_resource: targetResource,
      severity,
      actor_type: actorType,
      from_date: fromDate,
      to_date: toDate,
      page,
      limit,
    });

    auditLogs = response.data ?? [];
    pagination = response.pagination ?? pagination;
  } catch (error) {
    const display = toDisplayError(error, "Unable to load audit logs. Please try again.");
    errorMessage = "Unable to load audit logs";
    errorDetails = [display.message, ...display.details].filter(Boolean);
  }

  const total = pagination.total ?? 0;
  const start = total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const end = total === 0 ? 0 : Math.min(pagination.page * pagination.limit, total);

  const warningCount = auditLogs.filter(
    (item) => String(item.severity || "").toUpperCase() === "WARNING",
  ).length;
  const criticalCount = auditLogs.filter(
    (item) => String(item.severity || "").toUpperCase() === "CRITICAL",
  ).length;

  const common = getMostCommonResource(auditLogs);
  const latestEvent = auditLogs[0]?.timestamp || null;
  const resetHref = buildResetHref(limit);

  return (
    <section className="max-w-full space-y-6 pb-24 md:pb-8">
      <header className="max-w-full overflow-hidden rounded-[28px] border border-gray-200 bg-white px-5 py-5 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
            <p className="mt-1 text-sm text-gray-600">
              Monitor important changes across agents, properties, clients, appointments, exports, and staff sessions.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-600">
            <i className="fa-solid fa-shield-halved" />
            Monitoring
          </div>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">Events shown</p>
            <i className="fa-solid fa-wave-square text-gray-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">{auditLogs.length}</p>
        </article>

        <article className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">Warnings/Critical</p>
            <i className="fa-solid fa-triangle-exclamation text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">{warningCount} / {criticalCount}</p>
        </article>

        <article className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">Most common resource</p>
            <i className="fa-solid fa-layer-group text-emerald-600" />
          </div>
          <p className="mt-2 break-words text-lg font-semibold text-gray-900">{formatWords(common.resource)}</p>
          <p className="mt-1 text-xs text-gray-500">{common.count} event{common.count === 1 ? "" : "s"}</p>
        </article>

        <article className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">Latest event</p>
            <i className="fa-regular fa-clock text-slate-500" />
          </div>
          <p className="mt-2 text-sm font-semibold text-gray-900">{formatDateTime(latestEvent)}</p>
        </article>
      </div>

      <AdminAuditFilters
        actionPath="/dashboard/audit"
        currentSearch={search}
        currentAction={action}
        currentTargetResource={targetResource}
        currentSeverity={severity}
        currentActorType={actorType}
        currentFromDate={fromDate}
        currentToDate={toDate}
        currentLimit={limit}
      />

      {errorMessage ? (
        <section className="max-w-full overflow-hidden rounded-[28px] border border-red-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-red-700">Unable to load audit logs</h2>
          <p className="mt-1 text-sm text-gray-600">Please try again.</p>

          {errorDetails.length > 0 ? (
            <details className="mt-4 max-w-full overflow-hidden rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
              <summary className="cursor-pointer font-medium">Technical details</summary>
              <div className="mt-2 space-y-1 break-all font-mono text-xs">
                {errorDetails.map((detail, index) => (
                  <p key={`${detail}-${index}`}>{detail}</p>
                ))}
              </div>
            </details>
          ) : null}
        </section>
      ) : (
        <section className="max-w-full overflow-hidden rounded-[28px] border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-col gap-3 border-b border-gray-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-gray-700">
                {total > 0
                  ? `Showing ${start}-${end} of ${total}`
                  : "Showing 0 results"}
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                Page {pagination.page} of {Math.max(1, pagination.totalPages || 1)}
              </p>
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-2">
              <form action="/dashboard/audit" method="get" className="flex max-w-full flex-wrap items-center gap-2">
                <input type="hidden" name="page" value="1" />
                {search ? <input type="hidden" name="search" value={search} /> : null}
                {action ? <input type="hidden" name="action" value={action} /> : null}
                {targetResource ? <input type="hidden" name="target_resource" value={targetResource} /> : null}
                {severity ? <input type="hidden" name="severity" value={severity} /> : null}
                {actorType ? <input type="hidden" name="actor_type" value={actorType} /> : null}
                {fromDate ? <input type="hidden" name="from_date" value={fromDate} /> : null}
                {toDate ? <input type="hidden" name="to_date" value={toDate} /> : null}

                <label className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                  <span>Per page</span>
                  <select
                    name="limit"
                    defaultValue={String(limit)}
                    className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
                  >
                    {perPageOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-xl border border-gray-200 px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  Apply
                </button>
              </form>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 px-6 py-10 text-center">
              <h3 className="text-lg font-semibold text-gray-900">No audit logs found</h3>
              <p className="mt-1 text-sm text-gray-600">Try changing your filters or clearing the search.</p>
              <Link
                href={resetHref}
                className="mt-4 inline-flex h-10 items-center rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Reset filters
              </Link>
            </div>
          ) : (
            <AuditTable items={auditLogs} />
          )}

          <div className="mt-5 flex flex-col gap-3 border-t border-gray-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-xs text-gray-500">
              Keep filters and search while navigating pages.
            </p>
            <div className="w-full max-w-full lg:ml-auto lg:w-auto [&>div]:rounded-2xl [&>div]:border-gray-200 [&>div]:bg-gray-50">
              <Pagination basePath="/dashboard/audit" searchParams={params} pagination={pagination} />
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
