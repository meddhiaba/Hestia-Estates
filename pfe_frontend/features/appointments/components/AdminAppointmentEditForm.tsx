"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import type { Appointment } from "@/lib/models";

const APPOINTMENT_STATUSES = ["SCHEDULED", "CONFIRMED", "CANCELLED", "COMPLETED"] as const;
type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

// Handles to date time local.
function toDateTimeLocal(isoValue: string) {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

// Handles to iso from local.
function toIsoFromLocal(localValue: string) {
  if (!localValue) return "";
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

// Renders the admin appointment edit form component.
export default function AdminAppointmentEditForm({
  appointment,
}: {
  appointment: Appointment;
}) {
  const router = useRouter();
  const [startTime, setStartTime] = useState(toDateTimeLocal(appointment.start_time));
  const [endTime, setEndTime] = useState(toDateTimeLocal(appointment.end_time));
  const [status, setStatus] = useState<AppointmentStatus>(
    APPOINTMENT_STATUSES.includes(appointment.status as AppointmentStatus)
      ? (appointment.status as AppointmentStatus)
      : "SCHEDULED",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!startTime || !endTime || loading) return false;
    return new Date(endTime).getTime() > new Date(startTime).getTime();
  }, [startTime, endTime, loading]);

  // Handles on submit.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await apiFetchClient(`/appointments/${appointment.id}`, {
        method: "PUT",
        body: JSON.stringify({
          start_time: toIsoFromLocal(startTime),
          end_time: toIsoFromLocal(endTime),
          status,
        }),
      });

      setSuccess("Appointment updated successfully.");
      router.refresh();
    } catch (err) {
      const display = toDisplayError(err, "Could not update this appointment. Please try again.", {
        context: "AdminAppointmentEditForm.onSubmit",
      });
      setError(display.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div className="grid gap-3 rounded-xl border border-border bg-surface-2/50 p-4 text-sm">
        <div>
          <span className="text-muted">Appointment ID:</span>{" "}
          <span className="font-medium text-foreground">{appointment.id}</span>
        </div>
        <div>
          <span className="text-muted">Client:</span>{" "}
          <span className="font-medium text-foreground">
            {appointment.client ? `${appointment.client.first_name} ${appointment.client.last_name}` : "N/A"}
          </span>
        </div>
        <div>
          <span className="text-muted">Agent:</span>{" "}
          <span className="font-medium text-foreground">
            {appointment.agent ? `${appointment.agent.first_name} ${appointment.agent.last_name}` : "N/A"}
          </span>
        </div>
        <div>
          <span className="text-muted">Property:</span>{" "}
          <span className="font-medium text-foreground">{appointment.property?.title || "N/A"}</span>
        </div>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2 text-sm">
            <span className="font-medium text-foreground">Start time</span>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="h-11 rounded-xl border border-border bg-surface px-3 outline-none transition focus:border-brand"
              required
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-foreground">End time</span>
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="h-11 rounded-xl border border-border bg-surface px-3 outline-none transition focus:border-brand"
              required
            />
          </label>
        </div>

        <label className="grid gap-2 text-sm">
          <span className="font-medium text-foreground">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
            className="h-11 rounded-xl border border-border bg-surface px-3 outline-none transition focus:border-brand"
          >
            {APPOINTMENT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium text-foreground">Client note</span>
          <div className="rounded-xl border border-border bg-surface px-3 py-3 text-sm text-foreground">
            {appointment.client_note || appointment.notes || "No client note."}
          </div>
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium text-foreground">Agent note</span>
          <div className="rounded-xl border border-border bg-surface px-3 py-3 text-sm text-foreground">
            {appointment.agent_note || "No agent note."}
          </div>
        </label>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        ) : null}
        {success ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Saving..." : "Save appointment"}
          </button>
        </div>
      </form>
    </section>
  );
}
