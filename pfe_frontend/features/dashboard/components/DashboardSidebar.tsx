import Link from "next/link";

import type { DashboardUser } from "@/features/auth/dashboard";
import {
  getDashboardNavItemsForUser,
  getDashboardPanelTitle,
} from "@/features/dashboard/components/shared/navigation/dashboardNav";

// Renders the dashboard sidebar component.
export default function DashboardSidebar({ user }: { user: DashboardUser }) {
  const items = getDashboardNavItemsForUser(user);
  const title =
    user.kind === "CLIENT"
      ? getDashboardPanelTitle("CLIENT")
      : getDashboardPanelTitle("STAFF", user.staff.role);

  return (
    <aside className="hidden w-64 border-r border-border bg-surface p-6 md:block">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Dashboard
        </p>
        <h2 className="mt-2 text-lg font-bold text-foreground">{title}</h2>
      </div>

      <nav className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
