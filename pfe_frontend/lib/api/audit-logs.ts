import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";

export type AuditLogItem = {
  id: string;
  action: string;
  target_resource: string;
  target_id: string | null;
  summary: string | null;
  severity: "INFO" | "WARNING" | "CRITICAL" | string;
  actor_type: "ADMIN" | "AGENT" | "CLIENT" | "SYSTEM" | string;
  ip_address: string | null;
  user_agent: string | null;
  changes: unknown;
  metadata: unknown;
  admin_id: string | null;
  timestamp: string;
  admin?: {
    id: string;
    email: string;
    is_super_admin?: boolean;
    status?: string;
  } | null;
};

export type AuditLogsQuery = {
  search?: string;
  action?: string;
  target_resource?: string;
  severity?: string;
  actor_type?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
};

// Handles set if present.
function setIfPresent(query: URLSearchParams, key: string, value: string | number | undefined) {
  if (value === undefined || value === null) return;
  const normalized = String(value).trim();
  if (!normalized) return;
  query.set(key, normalized);
}

// Fetches audit logs.
export async function fetchAuditLogs(params: AuditLogsQuery) {
  const query = new URLSearchParams();

  setIfPresent(query, "search", params.search);
  setIfPresent(query, "action", params.action);
  setIfPresent(query, "target_resource", params.target_resource);
  setIfPresent(query, "severity", params.severity);
  setIfPresent(query, "actor_type", params.actor_type);
  setIfPresent(query, "from_date", params.from_date);
  setIfPresent(query, "to_date", params.to_date);
  setIfPresent(query, "page", params.page);
  setIfPresent(query, "limit", params.limit);

  const suffix = query.toString() ? `?${query.toString()}` : "";

  return apiFetchServer<ApiListSuccess<AuditLogItem>>(`/audit-logs${suffix}`, {
    method: "GET",
    authContext: "staff",
  });
}
