"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import type { StaffRole } from "@/features/auth/staff";
import {
  getDashboardNavItems,
  getDashboardPanelTitle,
} from "@/features/dashboard/components/shared/navigation/dashboardNav";

type DashboardMobileNavProps = {
  kind: "CLIENT" | "STAFF";
  staffRole?: StaffRole;
};

// Renders the dashboard mobile nav component.
export default function DashboardMobileNav({ kind, staffRole }: DashboardMobileNavProps) {
  const [open, setOpen] = useState(false);

  const panelTitle = useMemo(() => getDashboardPanelTitle(kind, staffRole), [kind, staffRole]);
  const items = useMemo(() => getDashboardNavItems(kind, staffRole), [kind, staffRole]);

  useEffect(() => {
    if (!open) return;

    // Handles on key down.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open dashboard menu"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-2xl border border-border bg-surface px-3 text-sm font-medium text-foreground shadow-sm hover:bg-surface-2 md:hidden"
      >
        <i className="fa-solid fa-bars" aria-hidden="true" />
        Menu
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close dashboard menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[70] bg-black/40 md:hidden"
          />

          <aside className="fixed inset-y-0 left-0 z-[80] w-72 max-w-[85vw] overflow-y-auto border-r border-border bg-surface p-5 shadow-sm md:hidden">
            <div className="mb-6 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Dashboard
                </p>
                <h2 className="mt-2 text-lg font-bold text-foreground">{panelTitle}</h2>
              </div>

              <button
                type="button"
                aria-label="Close dashboard menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground hover:bg-surface"
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>

            <nav className="space-y-2">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-2xl px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-2"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        </>
      ) : null}
    </>
  );
}
