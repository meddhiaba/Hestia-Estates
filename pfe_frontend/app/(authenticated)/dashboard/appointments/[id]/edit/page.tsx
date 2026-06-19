import Link from "next/link";
import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import type { Appointment } from "@/lib/models";

import { AdminAppointmentEditForm } from "@/features/appointments";

// Renders the dashboard appointment edit page component.
export default async function DashboardAppointmentEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireDashboardUser("/dashboard/appointments");

  if (user.kind === "CLIENT") notFound();
  if (user.staff.role !== "ADMIN") notFound();

  const { id } = await params;

  let appointment: Appointment | null = null;
  try {
    const response = await apiFetchServer<ApiItemSuccess<Appointment>>(`/appointments/${id}`, {
      method: "GET",
    });
    appointment = response?.data ?? null;
  } catch {
    appointment = null;
  }

  if (!appointment) notFound();

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Edit Appointment</h1>
          <p className="text-sm text-muted">Update appointment timing and status. Notes are shown read-only.</p>
        </div>
        <Link
          href="/dashboard/appointments"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-2"
        >
          Back to appointments
        </Link>
      </div>

      <AdminAppointmentEditForm appointment={appointment} />
    </section>
  );
}
