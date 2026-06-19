import type { ReactNode } from "react";

import type { DashboardUser } from "@/features/auth/dashboard";
import DashboardSidebar from "./DashboardSidebar";
import DashboardTopbar from "./DashboardTopbar";

// Renders the dashboard shell component.
export default function DashboardShell({
  user,
  children,
}: {
  user: DashboardUser;
  children: ReactNode;
}) {
  return (
    <div className="dashboard-theme min-h-screen max-w-full overflow-x-hidden bg-surface text-foreground">
      <div className="flex min-h-screen w-full max-w-full">
        <DashboardSidebar user={user} />

        <div className="flex min-h-screen min-w-0 max-w-full flex-1 flex-col">
          <DashboardTopbar user={user} />
          <main className="min-w-0 max-w-full flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
