import Link from "next/link";
import type { DashboardUser } from "@/features/auth/dashboard";
import ThemeToggle from "@/components/ThemeToggle";
import DashboardMobileNav from "./DashboardMobileNav";
import StaffLogoutButton from "./shared/StaffLogoutButton";
import ClientLogoutButton from "./client/ClientLogoutButton";
import { composeEmailHref } from "@/lib/email";

// Renders the dashboard topbar component.
export default function DashboardTopbar({ user }: { user: DashboardUser }) {
  const isStaff = user.kind === "STAFF";
  const fullName =
    user.kind === "CLIENT"
      ? `${user.client.first_name} ${user.client.last_name}`
      : user.staff.role !== "ADMIN"
        ? `${user.staff.first_name} ${user.staff.last_name}`
        : null;

  const badge = user.kind === "CLIENT" ? "CLIENT" : user.staff.role;

  return (
    <header className="border-b border-border bg-surface px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted">Welcome back</p>
          <h1 className="truncate text-lg font-semibold text-foreground sm:text-xl">
            {fullName ? fullName : isStaff ? (
              <a
                href={composeEmailHref({
                  to: user.staff.email,
                  subject: "Hestia dashboard message",
                  body: "Hello,\n\n",
                  preferGmail: true,
                })}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                {user.staff.email}
              </a>
            ) : (
              "Client"
            )}
          </h1>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <DashboardMobileNav
            kind={user.kind}
            staffRole={user.kind === "STAFF" ? user.staff.role : undefined}
          />
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground shadow-sm transition hover:bg-surface-2"
          >
            <i className="fa-solid fa-house" aria-hidden="true" />
            Home
          </Link>
          <ThemeToggle />
          <div className="shrink-0 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted sm:text-sm">
            {badge}
          </div>
          {user.kind === "STAFF" ? <StaffLogoutButton /> : <ClientLogoutButton />}
        </div>
      </div>
    </header>
  );
}
