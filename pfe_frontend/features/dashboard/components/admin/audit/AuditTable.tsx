"use client";

import { useState } from "react";

import type { AuditLogItem } from "@/lib/api/audit-logs";

type AuditTableProps = {
  items: AuditLogItem[];
  emptyMessage?: string;
};

type ChangedField = {
  field: string;
  before: unknown;
  after: unknown;
};

// Handles is record.
function isRecord(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

// Formats words.
function formatWords(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// Returns action label.
function getActionLabel(action: string) {
  const map: Record<string, string> = {
    PROPERTY_UPDATE: "Property updated",
    PROPERTY_CREATE: "Property created",
    PROPERTY_DELETE: "Property deleted",
    AGENT_CREATE: "Agent created",
    AGENT_UPDATE: "Agent updated",
    AGENT_DELETE: "Agent deleted",
    CLIENT_CREATE: "Client created",
    CLIENT_UPDATE: "Client updated",
    CLIENT_DELETE: "Client deleted",
    APPOINTMENT_CREATE: "Appointment created",
    APPOINTMENT_UPDATE: "Appointment updated",
    APPOINTMENT_CANCELLED: "Appointment cancelled",
    APPOINTMENTS_EXPORT: "Appointments exported",
    ADMIN_LOGIN: "Admin login",
    ADMIN_LOGOUT: "Admin logout",
    AGENT_LOGIN: "Agent login",
    AGENT_LOGOUT: "Agent logout",
    QUESTIONNAIRE_SUBMISSION_CREATE: "Questionnaire submitted",
    QUESTIONNAIRE_SUBMISSION_VIEW: "Questionnaire submission viewed",
    QUESTIONNAIRE_SUBMISSION_LIST: "Questionnaire submissions viewed",
  };

  return map[action] || formatWords(action || "Unknown action");
}

// Returns action icon.
function getActionIcon(action: string, resource: string) {
  const key = String(action || "").toUpperCase();
  const target = String(resource || "").toUpperCase();

  if (key.includes("LOGIN")) return "fa-right-to-bracket";
  if (key.includes("LOGOUT")) return "fa-right-from-bracket";
  if (key.includes("DELETE") || key.includes("CANCEL")) return "fa-trash-can";
  if (key.includes("CREATE")) return "fa-plus";
  if (key.includes("UPDATE")) return "fa-pen-to-square";
  if (key.includes("EXPORT")) return "fa-file-export";
  if (target === "PROPERTY") return "fa-house";
  if (target === "APPOINTMENT") return "fa-calendar-check";
  if (target === "AGENT") return "fa-user-tie";
  if (target === "CLIENT") return "fa-user";

  return "fa-shield-halved";
}

// Returns severity class.
function getSeverityClass(severity: string) {
  const key = String(severity || "").toUpperCase();

  if (key === "CRITICAL") return "border-red-200 bg-red-50 text-red-700";
  if (key === "WARNING") return "border-amber-200 bg-amber-50 text-amber-700";

  return "border-blue-200 bg-blue-50 text-blue-700";
}

// Returns resource class.
function getResourceClass(resource: string) {
  const key = String(resource || "").toUpperCase();

  if (key === "PROPERTY") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (key === "APPOINTMENT") return "border-cyan-200 bg-cyan-50 text-cyan-700";
  if (key === "EXPORT") return "border-orange-200 bg-orange-50 text-orange-700";
  if (key === "AGENT") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  if (key === "CLIENT") return "border-violet-200 bg-violet-50 text-violet-700";
  if (key === "QUESTIONNAIRE" || key === "QUESTIONNAIRE_SUBMISSION") {
    return "border-purple-200 bg-purple-50 text-purple-700";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

// Returns actor class.
function getActorClass(actor: string) {
  const key = String(actor || "").toUpperCase();

  if (key === "ADMIN") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (key === "AGENT") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  if (key === "CLIENT") return "border-violet-200 bg-violet-50 text-violet-700";

  return "border-slate-200 bg-slate-50 text-slate-700";
}

// Formats audit date.
function formatAuditDate(timestamp?: string | null) {
  if (!timestamp) return "Unknown date";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  // Returns get.
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
}

// Handles summarize actor.
function summarizeActor(item: AuditLogItem) {
  if (item.admin?.email) return item.admin.email;

  if (isRecord(item.metadata) && isRecord(item.metadata.actor)) {
    const actor = item.metadata.actor;

    if (typeof actor.email === "string" && actor.email.trim()) {
      return actor.email;
    }

    if (typeof actor.name === "string" && actor.name.trim()) {
      return actor.name;
    }
  }

  return formatWords(item.actor_type || "System");
}

// Normalizes value.
function normalizeValue(value: unknown) {
  if (value === null || value === undefined) return "-";

  if (typeof value === "string") {
    return value.length > 120 ? `${value.slice(0, 117)}...` : value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const isSimple = value.every((item) => {
      const t = typeof item;
      return item === null || t === "string" || t === "number" || t === "boolean";
    });

    if (isSimple && value.length <= 6) {
      return value.map((item) => String(item)).join(", ");
    }

    return `[${value.length} items]`;
  }

  if (isRecord(value)) {
    const keys = Object.keys(value);
    return `{${keys.length} field${keys.length === 1 ? "" : "s"}}`;
  }

  return String(value);
}

// Handles serialize comparable.
function serializeComparable(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

// Builds changed fields.
function buildChangedFields(before: unknown, after: unknown): ChangedField[] {
  if (!isRecord(before) || !isRecord(after)) return [];

  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const rows: ChangedField[] = [];

  for (const key of keys) {
    const beforeValue = before[key];
    const afterValue = after[key];

    if (serializeComparable(beforeValue) === serializeComparable(afterValue)) {
      continue;
    }

    rows.push({
      field: key,
      before: beforeValue,
      after: afterValue,
    });
  }

  return rows.slice(0, 60);
}

// Formats value.
function formatValue(value: unknown) {
  const normalized = normalizeValue(value);
  return normalized || "-";
}

// Returns raw json.
function getRawJson(value: unknown) {
  if (value === null || value === undefined) return null;

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

// Returns metadata entries.
function getMetadataEntries(metadata: unknown) {
  if (!isRecord(metadata)) return [] as Array<[string, unknown]>;
  return Object.entries(metadata);
}

// Renders the audit table component.
export default function AuditTable({
  items,
  emptyMessage = "No audit logs found.",
}: AuditTableProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Handles toggle details.
  const toggleDetails = (id: string) => {
    setExpanded((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Handles copy target id.
  const copyTargetId = async (rowId: string, targetId: string | null) => {
    if (!targetId) return;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(targetId);
      }
      setCopiedId(rowId);
      setTimeout(() => setCopiedId((current) => (current === rowId ? null : current)), 1400);
    } catch {
      setCopiedId(null);
    }
  };

  if (!items.length) {
    return (
      <div className="rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm text-gray-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="max-w-full space-y-3">
      {items.map((item) => {
        const showDetails = Boolean(expanded[item.id]);
        const changesSource = isRecord(item.changes) ? item.changes : null;
        const beforeValue = changesSource?.before;
        const afterValue = changesSource?.after;
        const changedFields = buildChangedFields(beforeValue, afterValue);
        const metadataEntries = getMetadataEntries(item.metadata);

        return (
          <article
            key={item.id}
            className="max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-gray-200 bg-gray-50 text-gray-600">
                  <i className={`fa-solid ${getActionIcon(item.action, item.target_resource)} text-sm`} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-gray-900">{getActionLabel(item.action)}</h3>
                  <p className="mt-1 break-words text-sm leading-6 text-gray-600">
                    {item.summary || "No summary provided for this event."}
                  </p>
                  <p className="mt-1 break-all text-xs text-gray-500 md:break-normal">
                    By {summarizeActor(item)} - {formatAuditDate(item.timestamp)}
                  </p>

                  <div className="mt-2 flex max-w-full flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-gray-500">Target ID:</span>
                    <code className="max-w-full break-all rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-700">
                      {item.target_id || "-"}
                    </code>

                    {item.target_id ? (
                      <button
                        type="button"
                        onClick={() => copyTargetId(item.id, item.target_id)}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        <i className="fa-regular fa-copy text-[11px]" />
                        {copiedId === item.id ? "Copied" : "Copy ID"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex max-w-full flex-wrap items-center gap-2 lg:justify-end">
                <span className={`inline-flex max-w-full break-all rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getSeverityClass(item.severity)}`}>
                  {item.severity || "INFO"}
                </span>
                <span className={`inline-flex max-w-full break-all rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getResourceClass(item.target_resource)}`}>
                  {item.target_resource || "UNKNOWN"}
                </span>
                <span className={`inline-flex max-w-full break-all rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getActorClass(item.actor_type)}`}>
                  {item.actor_type || "SYSTEM"}
                </span>
              </div>
            </div>

            <div className="mt-3 border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => toggleDetails(item.id)}
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900"
                aria-expanded={showDetails}
              >
                <i className={`fa-solid fa-chevron-${showDetails ? "up" : "down"} text-[11px] text-gray-500`} />
                {showDetails ? "Hide technical details" : "Show technical details"}
              </button>
            </div>

            {showDetails ? (
              <div className="mt-3 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-3 sm:p-4">
                <div className="grid gap-3 lg:grid-cols-2">
                  <section className="max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Overview</h4>
                    <dl className="mt-2 space-y-1.5 text-sm text-gray-700">
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Action</dt>
                        <dd className="min-w-0 break-all font-medium text-gray-900">{item.action || "-"}</dd>
                      </div>
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Resource</dt>
                        <dd className="min-w-0 break-all font-medium text-gray-900">{item.target_resource || "-"}</dd>
                      </div>
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Target ID</dt>
                        <dd className="min-w-0 break-all font-mono text-xs text-gray-900">{item.target_id || "-"}</dd>
                      </div>
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Actor type</dt>
                        <dd className="min-w-0 break-all font-medium text-gray-900">{item.actor_type || "-"}</dd>
                      </div>
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Admin ID</dt>
                        <dd className="min-w-0 break-all font-mono text-xs text-gray-900">{item.admin_id || "-"}</dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">Timestamp</dt>
                        <dd className="min-w-0 break-words font-medium text-gray-900">{formatAuditDate(item.timestamp)}</dd>
                      </div>
                    </dl>
                  </section>

                  <section className="max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-3">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Request</h4>
                    <dl className="mt-2 space-y-1.5 text-sm text-gray-700">
                      <div className="grid gap-1 border-b border-gray-100 pb-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-3">
                        <dt className="text-gray-500">IP address</dt>
                        <dd className="min-w-0 break-all font-mono text-xs text-gray-900">{item.ip_address || "-"}</dd>
                      </div>
                      <div className="space-y-1">
                        <dt className="text-gray-500">User agent</dt>
                        <dd className="max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-xs leading-5 text-gray-700 md:break-words">
                          {item.user_agent || "-"}
                        </dd>
                      </div>
                    </dl>
                  </section>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <section className="max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-3 lg:col-span-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Changes</h4>

                    {changedFields.length > 0 ? (
                      <div className="mt-2 overflow-x-auto rounded-lg border border-gray-200">
                        <table className="w-full min-w-[640px] text-xs">
                          <thead className="bg-gray-50 text-left text-gray-500">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Field</th>
                              <th className="px-3 py-2 font-semibold">Before</th>
                              <th className="px-3 py-2 font-semibold">After</th>
                            </tr>
                          </thead>
                          <tbody>
                            {changedFields.map((field) => (
                              <tr key={field.field} className="border-t border-gray-100 align-top">
                                <td className="px-3 py-2 font-mono text-gray-700">{field.field}</td>
                                <td className="px-3 py-2 break-all text-gray-600">{formatValue(field.before)}</td>
                                <td className="px-3 py-2 break-all text-gray-900">{formatValue(field.after)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-gray-500">
                        No compact before/after diff is available for this event.
                      </p>
                    )}

                    {item.changes !== null && item.changes !== undefined ? (
                      <details className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2">
                        <summary className="cursor-pointer text-xs font-medium text-gray-700">View raw JSON</summary>
                        <pre className="mt-2 max-h-64 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-white p-2 text-[11px] text-gray-700">
{getRawJson(item.changes)}
                        </pre>
                      </details>
                    ) : null}
                  </section>

                  <section className="max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-3 lg:col-span-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Metadata</h4>

                    {metadataEntries.length > 0 ? (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {metadataEntries.map(([key, value]) => (
                          <div key={key} className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2">
                            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{formatWords(key)}</div>
                            <div className="mt-1 break-all text-xs text-gray-700 md:break-words">{formatValue(value)}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-gray-500">No metadata recorded for this event.</p>
                    )}

                    {item.metadata !== null && item.metadata !== undefined ? (
                      <details className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2">
                        <summary className="cursor-pointer text-xs font-medium text-gray-700">Raw metadata JSON</summary>
                        <pre className="mt-2 max-h-64 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-white p-2 text-[11px] text-gray-700">
{getRawJson(item.metadata)}
                        </pre>
                      </details>
                    ) : null}
                  </section>
                </div>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
