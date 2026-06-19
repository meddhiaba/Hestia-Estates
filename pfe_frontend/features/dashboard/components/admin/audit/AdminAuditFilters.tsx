"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type AdminAuditFiltersProps = {
  actionPath: string;
  currentSearch?: string;
  currentAction?: string;
  currentTargetResource?: string;
  currentSeverity?: string;
  currentActorType?: string;
  currentFromDate?: string;
  currentToDate?: string;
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
    action: string;
    target_resource: string;
    severity: string;
    actor_type: string;
    from_date: string;
    to_date: string;
    limit: number;
  },
  clearKey?: string,
) {
  const query = new URLSearchParams();

  query.set("page", "1");
  query.set("limit", String(params.limit));

  const entries: Array<[string, string]> = [
    ["search", params.search],
    ["action", params.action],
    ["target_resource", params.target_resource],
    ["severity", params.severity],
    ["actor_type", params.actor_type],
    ["from_date", params.from_date],
    ["to_date", params.to_date],
  ];

  for (const [key, value] of entries) {
    const normalized = String(value || "").trim();
    if (!normalized || key === clearKey) continue;
    query.set(key, normalized);
  }

  return `${actionPath}?${query.toString()}`;
}

// Renders the admin audit filters component.
export default function AdminAuditFilters({
  actionPath,
  currentSearch = "",
  currentAction = "",
  currentTargetResource = "",
  currentSeverity = "",
  currentActorType = "",
  currentFromDate = "",
  currentToDate = "",
  currentLimit = 10,
}: AdminAuditFiltersProps) {
  const hasAdvancedFilters = Boolean(
    currentAction ||
      currentTargetResource ||
      currentSeverity ||
      currentActorType ||
      currentFromDate ||
      currentToDate,
  );

  const [showAdvanced, setShowAdvanced] = useState(hasAdvancedFilters);

  const resetHref = buildHref(
    actionPath,
    {
      search: "",
      action: "",
      target_resource: "",
      severity: "",
      actor_type: "",
      from_date: "",
      to_date: "",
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
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "search",
        ),
      });
    }

    if (currentAction.trim()) {
      next.push({
        key: "action",
        label: "Action",
        value: formatLabel(currentAction),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "action",
        ),
      });
    }

    if (currentTargetResource.trim()) {
      next.push({
        key: "target_resource",
        label: "Resource",
        value: formatLabel(currentTargetResource),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "target_resource",
        ),
      });
    }

    if (currentSeverity.trim()) {
      next.push({
        key: "severity",
        label: "Severity",
        value: formatLabel(currentSeverity),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "severity",
        ),
      });
    }

    if (currentActorType.trim()) {
      next.push({
        key: "actor_type",
        label: "Actor",
        value: formatLabel(currentActorType),
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "actor_type",
        ),
      });
    }

    if (currentFromDate.trim()) {
      next.push({
        key: "from_date",
        label: "From",
        value: currentFromDate,
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "from_date",
        ),
      });
    }

    if (currentToDate.trim()) {
      next.push({
        key: "to_date",
        label: "To",
        value: currentToDate,
        removeHref: buildHref(
          actionPath,
          {
            search: currentSearch,
            action: currentAction,
            target_resource: currentTargetResource,
            severity: currentSeverity,
            actor_type: currentActorType,
            from_date: currentFromDate,
            to_date: currentToDate,
            limit: currentLimit,
          },
          "to_date",
        ),
      });
    }

    return next;
  }, [
    actionPath,
    currentAction,
    currentActorType,
    currentFromDate,
    currentLimit,
    currentSearch,
    currentSeverity,
    currentTargetResource,
    currentToDate,
  ]);

  return (
    <section className="max-w-full overflow-hidden rounded-[28px] border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <form action={actionPath} method="get" className="max-w-full space-y-4">
        <input type="hidden" name="page" value="1" />
        <input type="hidden" name="limit" value={String(currentLimit)} />

        <div className="flex max-w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full min-w-0 lg:max-w-2xl">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <i className="fa-solid fa-magnifying-glass" />
            </span>
            <input
              type="search"
              name="search"
              defaultValue={currentSearch}
              placeholder="Search summary, action, resource, target ID, or admin email"
              className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm text-gray-800 outline-none transition focus:border-gray-400 focus:bg-white"
            />
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              aria-expanded={showAdvanced}
              aria-controls="audit-advanced-filters"
            >
              <i className="fa-solid fa-sliders text-xs" />
              Filters
              <i
                className={`fa-solid fa-chevron-${showAdvanced ? "up" : "down"} text-[10px] text-gray-500`}
              />
            </button>

            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white transition hover:bg-gray-800"
            >
              <i className="fa-solid fa-check text-xs" />
              Apply
            </button>

            <Link
              href={resetHref}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <i className="fa-solid fa-rotate-left text-xs" />
              Reset
            </Link>
          </div>
        </div>

        <div
          id="audit-advanced-filters"
          className={`${showAdvanced ? "grid" : "hidden"} max-w-full gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3 sm:grid-cols-2 xl:grid-cols-6`}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Action</span>
            <select
              name="action"
              defaultValue={currentAction}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            >
              <option value="">All actions</option>
              <option value="LOGIN_LOGOUT">Login/Logout</option>
              <option value="CREATE">Create</option>
              <option value="UPDATE">Update</option>
              <option value="DELETE_CANCEL">Delete/Cancel</option>
              <option value="EXPORT">Export</option>
              <option value="QUESTIONNAIRE">Questionnaire</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Resource</span>
            <select
              name="target_resource"
              defaultValue={currentTargetResource}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            >
              <option value="">All resources</option>
              <option value="ADMIN">ADMIN</option>
              <option value="AGENT">AGENT</option>
              <option value="CLIENT">CLIENT</option>
              <option value="PROPERTY">PROPERTY</option>
              <option value="APPOINTMENT">APPOINTMENT</option>
              <option value="EXPORT">EXPORT</option>
              <option value="QUESTIONNAIRE">QUESTIONNAIRE</option>
              <option value="QUESTIONNAIRE_SUBMISSION">QUESTIONNAIRE_SUBMISSION</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Severity</span>
            <select
              name="severity"
              defaultValue={currentSeverity}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            >
              <option value="">All severities</option>
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Actor</span>
            <select
              name="actor_type"
              defaultValue={currentActorType}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            >
              <option value="">All actors</option>
              <option value="ADMIN">ADMIN</option>
              <option value="AGENT">AGENT</option>
              <option value="CLIENT">CLIENT</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">From date</span>
            <input
              type="date"
              name="from_date"
              defaultValue={currentFromDate}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">To date</span>
            <input
              type="date"
              name="to_date"
              defaultValue={currentToDate}
              className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-gray-400"
            />
          </label>
        </div>

        {chips.length > 0 ? (
          <div className="flex max-w-full flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">Active filters</span>
            {chips.map((chip) => (
              <Link
                key={chip.key}
                href={chip.removeHref}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                title={`Remove ${chip.label}`}
              >
                <span className="break-all">{chip.label}: {chip.value}</span>
                <i className="fa-solid fa-xmark text-[10px] text-gray-400" />
              </Link>
            ))}
          </div>
        ) : null}
      </form>
    </section>
  );
}
