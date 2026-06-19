import type { DashboardUser } from "@/features/auth/dashboard";
import type { StaffRole } from "@/features/auth/staff";

export type DashboardNavItem = {
  label: string;
  href: string;
};

const clientItems: DashboardNavItem[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Appointments", href: "/dashboard/appointments" },
  { label: "Saved Properties", href: "/dashboard/saved-properties" },
  { label: "Calendar", href: "/dashboard/calendar" },
  { label: "Profile", href: "/dashboard/profile" },
  { label: "Back to Home", href: "/" },
];

const adminItems: DashboardNavItem[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Appointments", href: "/dashboard/appointments" },
  { label: "Clients", href: "/dashboard/clients" },
  { label: "Agents", href: "/dashboard/agents" },
  { label: "Archived Agents", href: "/dashboard/agents?archive_status=archived" },
  { label: "Properties", href: "/dashboard/properties" },
  { label: "Archived Properties", href: "/dashboard/properties?archive_status=archived" },
  { label: "Audit", href: "/dashboard/audit" },
  { label: "Calendar", href: "/dashboard/calendar" },
  { label: "Back to Home", href: "/" },
];

const agentItems: DashboardNavItem[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Appointments", href: "/dashboard/appointments" },
  { label: "My Properties", href: "/dashboard/properties" },
  { label: "Calendar", href: "/dashboard/calendar" },
  { label: "Profile", href: "/dashboard/profile" },
  { label: "Back to Home", href: "/" },
];

// Returns the dashboard panel title for the current account.
export function getDashboardPanelTitle(kind: "CLIENT" | "STAFF", staffRole?: StaffRole) {
  if (kind === "CLIENT") return "Client Panel";
  if (staffRole === "ADMIN") return "Admin Panel";
  return "Agent Panel";
}

// Returns the dashboard navigation items for the current account.
export function getDashboardNavItems(kind: "CLIENT" | "STAFF", staffRole?: StaffRole) {
  if (kind === "CLIENT") return clientItems;
  if (staffRole === "ADMIN") return adminItems;
  return agentItems;
}

// Returns the dashboard navigation items using the resolved dashboard user object.
export function getDashboardNavItemsForUser(user: DashboardUser) {
  if (user.kind === "CLIENT") return clientItems;
  return user.staff.role === "ADMIN" ? adminItems : agentItems;
}
