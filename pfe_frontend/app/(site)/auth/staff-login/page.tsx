import { Suspense } from "react";

import { StaffLoginForm } from "@/features/auth";

export const dynamic = "force-dynamic";

// Renders the staff login page component.
export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-12">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="text-sm text-muted">Loading...</div>
          </div>
        </main>
      }
    >
      <StaffLoginForm />
    </Suspense>
  );
}
