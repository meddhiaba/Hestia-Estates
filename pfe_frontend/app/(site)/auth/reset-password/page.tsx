import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth";

export const dynamic = "force-dynamic";

// Renders the reset password page component.
export default function ResetPasswordPage() {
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
      <ResetPasswordForm />
    </Suspense>
  );
}
