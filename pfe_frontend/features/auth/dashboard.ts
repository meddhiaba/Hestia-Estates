import { redirect } from "next/navigation";

import { getCurrentClient, type ClientUser } from "@/features/auth/client";
import { getCurrentStaff, type StaffUser } from "@/features/auth/staff";

export type DashboardUser = { kind: "CLIENT"; client: ClientUser } | { kind: "STAFF"; staff: StaffUser };

// Builds dashboard login redirect.
function buildDashboardLoginRedirect(nextPath: string) {
  return `/auth/login?next=${encodeURIComponent(nextPath)}`;
}

// Returns current dashboard user.
export async function getCurrentDashboardUser(): Promise<DashboardUser | null> {
  const staff = await getCurrentStaff();
  if (staff) { return { kind: "STAFF", staff };}

  const client = await getCurrentClient();
  if (client) { return { kind: "CLIENT", client };}

  return null;
}

// Handles require dashboard user.
export async function requireDashboardUser(nextPath = "/dashboard"): Promise<DashboardUser> {

  const user = await getCurrentDashboardUser();
  
  if (!user) { redirect(buildDashboardLoginRedirect(nextPath));}

  return user;
}