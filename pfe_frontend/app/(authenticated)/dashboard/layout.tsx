import type { ReactNode } from "react";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { DashboardShell } from "@/features/dashboard";

// Renders the dashboard layout component.
export default async function DashboardLayout({children}: {children: ReactNode;}) {
  
  const user = await requireDashboardUser("/dashboard");
  return <DashboardShell user={user}>{children}</DashboardShell>;
}