import type { Pagination, ApiListSuccess } from "@/lib/api/types";
import type { AuditLogItem } from "@/lib/api/audit-logs";

export const mockAuditLogs: AuditLogItem[] = [
  {
    id: "a1",
    action: "PROPERTY_UPDATE",
    target_resource: "PROPERTY",
    target_id: "prop_882",
    summary: "Property \"Ocean Loft\" was updated.",
    severity: "INFO",
    actor_type: "ADMIN",
    ip_address: "127.0.0.1",
    user_agent: "MockBrowser/1.0",
    timestamp: "2026-03-15T13:27:57.000Z",
    admin_id: "admin_1",
    admin: {
      id: "admin_1",
      email: "admin@immobile.com",
      is_super_admin: true,
      status: "ACTIVE",
    },
    changes: {
      before: { price: 220000, status: "AVAILABLE" },
      after: { price: 210000, status: "UNDER_OFFER" },
    },
    metadata: {
      actor: { role: "ADMIN" },
    },
  },
  {
    id: "a2",
    action: "AGENT_CREATE",
    target_resource: "AGENT",
    target_id: "agent_112",
    summary: "Agent Jessica Hayes was created.",
    severity: "INFO",
    actor_type: "ADMIN",
    ip_address: "127.0.0.1",
    user_agent: "MockBrowser/1.0",
    timestamp: "2026-03-15T13:13:29.000Z",
    admin_id: "admin_2",
    admin: {
      id: "admin_2",
      email: "manager@immobile.com",
      is_super_admin: false,
      status: "ACTIVE",
    },
    changes: {
      before: null,
      after: { first_name: "Jessica", last_name: "Hayes" },
    },
    metadata: null,
  },
];

export const mockAuditPagination: Pagination = {
  total: mockAuditLogs.length,
  page: 1,
  limit: 12,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export const mockAuditResponse: ApiListSuccess<AuditLogItem> = {
  success: true,
  data: mockAuditLogs,
  pagination: mockAuditPagination,
};
