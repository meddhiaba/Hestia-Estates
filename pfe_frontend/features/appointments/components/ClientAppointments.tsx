"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import Button, { buttonStyles } from "@/components/ui/Button";
import { toDisplayError } from "@/lib/api/error-display";
import { formatDateTime } from "@/lib/format";
import { appointmentStatusLabel } from "@/lib/labels";
import type { Appointment, AppointmentStatus } from "@/lib/models";

// Returns api base url.
function getApiBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL || "/api";
  return base.replace(/\/+$/, "");
}

// Handles is active status.
function isActiveStatus(status: AppointmentStatus) {
  return status === "SCHEDULED" || status === "CONFIRMED";
}

// Handles status badge class.
function statusBadgeClass(status: AppointmentStatus) {
  if (status === "CONFIRMED") return "bg-brand-2/10 text-brand-2 border-brand-2/20";
  if (status === "SCHEDULED") return "bg-brand/10 text-brand border-brand/20";
  if (status === "CANCELLED") return "bg-foreground/5 text-muted border-border";
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

// Builds feedback href.
function buildFeedbackHref(appointment: Appointment) {
  const query = new URLSearchParams();
  query.set("appointmentId", appointment.id);
  if (appointment.property_id) query.set("propertyId", appointment.property_id);
  return `/client-portal/dashboard?${query.toString()}#feedback`;
}

// Renders the client appointments component.
export default function ClientAppointments({ initial }: { initial: Appointment[] }) {
  const [appointments, setAppointments] = useState(initial);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const orderedAppointments = useMemo(
    () => [...appointments].sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
    [appointments],
  );

  // Handles cancel appointment.
  async function cancelAppointment(id: string) {
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/appointments/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "CANCELLED" }),
      });

      // Handles json.
      const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
      if (!res.ok) {
        throw new Error(json?.message || "Unable to cancel appointment.");
      }

      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: "CANCELLED" } : a)));
    } catch (e) {
      const display = toDisplayError(e, "We could not cancel this visit right now. Please try again.", {
        context: "ClientAppointments.cancelAppointment",
      });
      setError(display.message);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="grid gap-4">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </div>
      ) : null}

      {orderedAppointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand">
              <i className="fa-solid fa-calendar-plus" aria-hidden="true" />
            </span>
            <div>
              <div className="font-semibold text-foreground">No visits booked yet</div>
              <p className="mt-1 text-sm text-muted">
                Explore properties and book your first Hestia visit in Telegram.
              </p>
              <Link
                href="/properties"
                className={buttonStyles({ variant: "primary", size: "sm", className: "mt-3" })}
              >
                Browse properties <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        orderedAppointments.map((appointment) => (
          <article
            key={appointment.id}
            className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-brand/10 blur-2xl" />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div>
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(appointment.status)}`}
                >
                  {appointmentStatusLabel[appointment.status]}
                </span>
                <h3 className="mt-2 text-base font-semibold text-foreground">
                  {appointment.property?.title || "Property visit"}
                </h3>
                <p className="mt-1 text-sm text-muted">
                  <i className="fa-solid fa-clock text-brand" aria-hidden="true" /> {formatDateTime(appointment.start_time)}
                </p>
              </div>

              <div className="text-sm text-muted">
                <div>
                  <span className="font-medium text-foreground">Agent:</span>{" "}
                  {appointment.agent
                    ? `${appointment.agent.first_name} ${appointment.agent.last_name}`
                    : "Assigned by Hestia Estate"}
                </div>
                <div className="mt-1">
                  <span className="font-medium text-foreground">Reference:</span> {appointment.id}
                </div>
              </div>
            </div>

            <div className="relative mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={`/properties/${appointment.property_id}`}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                View property <i className="fa-solid fa-house" aria-hidden="true" />
              </Link>

              {appointment.status === "COMPLETED" ? (
                <Link
                  href={buildFeedbackHref(appointment)}
                  className={buttonStyles({ variant: "primary", size: "sm" })}
                >
                  Open feedback zone <i className="fa-solid fa-star" aria-hidden="true" />
                </Link>
              ) : null}

              {isActiveStatus(appointment.status) ? (
                <Button
                  onClick={() => cancelAppointment(appointment.id)}
                  disabled={loadingId === appointment.id}
                  variant="secondary"
                  size="sm"
                >
                  {loadingId === appointment.id ? "Cancelling..." : "Cancel appointment"}
                </Button>
              ) : null}
            </div>
          </article>
        ))
      )}
    </div>
  );
}

