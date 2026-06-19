"use client";

import Link from "next/link";
import { useMemo } from "react";

type AdminAgentFiltersProps = {
  actionPath: string;
  currentSearch?: string;
  currentStatus?: string;
  currentArchiveStatus?: string;
  currentLimit?: number;
};

type FilterChip = {
  key: string;
  label: string;
  value: string;
  removeHref: string;
};

// Formats label.
function formatLabel(value: string) {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// Builds href.
function buildHref(
  actionPath: string,
  params: {
    search: string;
    status: string;
    archive_status: string;
    limit: number;
  },
  clearKey?: string,
) {
  const query = new URLSearchParams();

  query.set("page", "1");
  query.set("limit", String(params.limit));

  const entries: Array<[string, string]> = [
    ["search", params.search],
    ["status", params.status],
    ["archive_status", params.archive_status],
  ];

  for (const [key, value] of entries) {
    const normalized = String(value || "").trim();
    if (!normalized || key === clearKey) continue;
    query.set(key, normalized);
  }

  return `${actionPath}?${query.toString()}`;
}

// Renders the admin agent filters component.
export default function AdminAgentFilters({
  actionPath,
  currentSearch = "",
  currentStatus = "",
  currentArchiveStatus = "unarchived",
  currentLimit = 10,
}: AdminAgentFiltersProps) {
  const resetHref = buildHref(
    actionPath,
    {
      search: "",
      status: "",
      archive_status: "unarchived",
      limit: currentLimit,
    },
  );

  const chips = useMemo<FilterChip[]>(() => {
    const next: FilterChip[] = [];

    if (currentSearch.trim()) {
      next.push({
        key: "search",
        label: "Search",
        value: currentSearch.trim(),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            status: currentStatus,
            archive_status: currentArchiveStatus,
            limit: currentLimit,
          },
          "search",
        ),
      });
    }

    if (currentStatus.trim()) {
      next.push({
        key: "status",
        label: "Status",
        value: formatLabel(currentStatus),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            status: currentStatus,
            archive_status: currentArchiveStatus,
            limit: currentLimit,
          },
          "status",
        ),
      });
    }

    if (currentArchiveStatus.trim() && currentArchiveStatus !== "unarchived") {
      next.push({
        key: "archive_status",
        label: "Archive",
        value: formatLabel(currentArchiveStatus),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            status: currentStatus,
            archive_status: currentArchiveStatus,
            limit: currentLimit,
          },
          "archive_status",
        ),
      });
    }

    return next;
  }, [actionPath, currentSearch, currentStatus, currentArchiveStatus, currentLimit]);

  const hasAnyFilter = Boolean(
    currentSearch.trim() || currentStatus.trim() || (currentArchiveStatus && currentArchiveStatus !== "unarchived"),
  );

  return (
    <section className="max-w-full overflow-hidden rounded-[28px] border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <form action={actionPath} method="get" className="max-w-full space-y-4">
        <input type="hidden" name="page" value="1" />
        <input type="hidden" name="limit" value={String(currentLimit)} />

        <div className="flex max-w-full flex-col gap-3 sm:flex-row sm:items-end">
          {/* SEARCH INPUT */}
          <div className="relative w-full min-w-0 sm:max-w-md">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">
                Search
              </span>

              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                  <i className="fa-solid fa-magnifying-glass" />
                </span>

                <input
                  type="search"
                  name="search"
                  defaultValue={currentSearch}
                  placeholder="Name or email…"
                  className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm text-gray-800 outline-none transition focus:border-gray-400 focus:bg-white"
                />
              </div>
            </label>
          </div>

          {/* RIGHT SIDE */}
          <div className="flex flex-col gap-3 sm:ml-auto sm:flex-row sm:items-end">
            {/* STATUS */}
            <div className="w-full min-w-0 sm:w-48">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">
                  Status
                </span>

                <select
                  name="status"
                  defaultValue={currentStatus}
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="DELETED">Deleted</option>
                </select>
              </label>
            </div>

            <div className="w-full min-w-0 sm:w-48">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">
                  Archive
                </span>

                <select
                  name="archive_status"
                  defaultValue={currentArchiveStatus}
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
                >
                  <option value="unarchived">Unarchived</option>
                  <option value="archived">Archived</option>
                  <option value="all">All</option>
                </select>
              </label>
            </div>

            {/* ACTIONS */}
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white transition hover:bg-gray-800"
              >
                <i className="fa-solid fa-check text-xs" />
                Apply
              </button>

              {hasAnyFilter && (
                <Link
                  href={resetHref}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  <i className="fa-solid fa-rotate-left text-xs" />
                  Reset
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* ACTIVE FILTER CHIPS */}
        {chips.length > 0 ? (
          <div className="flex max-w-full flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">
              Active filters
            </span>
            {chips.map((chip) => (
              <Link
                key={chip.key}
                href={chip.removeHref}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                title={`Remove ${chip.label}`}
              >
                <span className="break-all">
                  {chip.label}: {chip.value}
                </span>
                <i className="fa-solid fa-xmark text-[10px] text-gray-400" />
              </Link>
            ))}
          </div>
        ) : null}
      </form>
    </section>
  );
}
