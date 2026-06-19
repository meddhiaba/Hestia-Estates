import Link from "next/link";
import type { Metadata } from "next";

import { RatingWidget } from "@/features/feedback";
import { requireClient } from "@/features/auth/client";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess, ApiListSuccess } from "@/lib/api/types";
import type { Appointment, Property } from "@/lib/models";

export const metadata: Metadata = {
  title: "Client Feedback",
};

type SearchParams = Record<string, string | string[] | undefined>;

type AppointmentDetail = Appointment & {
  property?: {
    id: string;
    title: string;
    address?: string | null;
  };
  agent?: {
    id: string;
    first_name: string;
    last_name: string;
  };
};

// Normalizes single.
function normalizeSingle(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] || "";
  return String(value || "").trim();
}

// Handles is uuid.
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// Formats date time.
function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";
  return parsed.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Builds next path.
function buildNextPath(searchParams: SearchParams) {
  const query = new URLSearchParams();
  const appointmentId = normalizeSingle(searchParams.appointmentId);
  const propertyId = normalizeSingle(searchParams.propertyId);
  if (appointmentId) query.set("appointmentId", appointmentId);
  if (propertyId) query.set("propertyId", propertyId);
  const qs = query.toString();
  return `/client-portal/dashboard${qs ? `?${qs}` : ""}#feedback`;
}

// Returns appointment.
async function getAppointment(appointmentId: string) {
  try {
    const response = await apiFetchServer<ApiItemSuccess<AppointmentDetail>>(`/appointments/${appointmentId}`, {
      method: "GET",
    });
    return response?.data || null;
  } catch {
    return null;
  }
}

// Returns property.
async function getProperty(propertyId: string) {
  try {
    const response = await apiFetchServer<ApiItemSuccess<Property>>(`/properties/${propertyId}`, { method: "GET" });
    return response?.data || null;
  } catch {
    return null;
  }
}

// Builds feedback href from appointment.
function buildFeedbackHrefFromAppointment(appointment: Appointment) {
  const query = new URLSearchParams();
  query.set("appointmentId", appointment.id);
  if (appointment.property_id) query.set("propertyId", appointment.property_id);
  return `/client-portal/dashboard?${query.toString()}#feedback`;
}

// Returns completed appointments.
async function getCompletedAppointments() {
  try {
    const response = await apiFetchServer<ApiListSuccess<Appointment>>("/appointments?limit=30&page=1", {
      method: "GET",
    });
    const appointments = response?.data || [];
    return appointments
      .filter((appointment) => appointment.status === "COMPLETED")
      .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
  } catch {
    return [];
  }
}

// Renders the client portal feedback page component.
export default async function ClientPortalFeedbackPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  // Handles resolved search.
  const resolvedSearch = (await searchParams) || {};
  const nextPath = buildNextPath(resolvedSearch);
  const client = await requireClient(nextPath);

  const appointmentIdRaw = normalizeSingle(resolvedSearch.appointmentId);
  const propertyIdRaw = normalizeSingle(resolvedSearch.propertyId);
  const appointmentId = isUuid(appointmentIdRaw) ? appointmentIdRaw : "";
  const propertyIdFromQuery = isUuid(propertyIdRaw) ? propertyIdRaw : "";

  const appointment = appointmentId ? await getAppointment(appointmentId) : null;
  const propertyId = appointment?.property?.id || appointment?.property_id || propertyIdFromQuery || "";

  const property = !appointment && propertyId ? await getProperty(propertyId) : null;
  const agentId = appointment?.agent?.id || property?.agent?.id || "";
  const propertyTitle = appointment?.property?.title || property?.title || "Property";
  const agentName = appointment?.agent
    ? `${appointment.agent.first_name} ${appointment.agent.last_name}`.trim()
    : property?.agent
      ? `${property.agent.first_name} ${property.agent.last_name}`.trim()
      : "Assigned agent";
  const shouldShowAppointmentPicker = !appointmentId && !propertyIdFromQuery;
  const hasFeedbackRequest = Boolean(appointmentId || propertyIdFromQuery);
  const completedAppointments = shouldShowAppointmentPicker ? await getCompletedAppointments() : [];

  return (
    <section className="mx-auto max-w-screen-xl space-y-6 px-4 py-10">
      <header className="rounded-[2rem] border border-border bg-[radial-gradient(ellipse_at_top_left,rgba(85,107,87,.16),transparent_58%),radial-gradient(ellipse_at_88%_10%,rgba(184,111,82,.20),transparent_56%)] p-6 shadow-sm">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          <i className="fa-solid fa-comment-dots text-brand" aria-hidden="true" />
          Feedback Zone
        </p>
        <h1 className="mt-3 font-heading text-3xl text-foreground">Thanks for your visit, {client.first_name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          Your opinion helps us improve service quality. Please rate your visit experience for both the property and
          the agent.
        </p>
      </header>

      {appointment ? (
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Visit Context</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-sm">
              <div className="text-xs uppercase tracking-[0.1em] text-muted">Property</div>
              <div className="mt-1 font-medium text-foreground">{propertyTitle}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-sm">
              <div className="text-xs uppercase tracking-[0.1em] text-muted">Agent</div>
              <div className="mt-1 font-medium text-foreground">{agentName}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-sm">
              <div className="text-xs uppercase tracking-[0.1em] text-muted">Start</div>
              <div className="mt-1 font-medium text-foreground">{formatDateTime(appointment.start_time)}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-sm">
              <div className="text-xs uppercase tracking-[0.1em] text-muted">End</div>
              <div className="mt-1 font-medium text-foreground">{formatDateTime(appointment.end_time)}</div>
            </div>
          </div>
        </article>
      ) : null}

      {shouldShowAppointmentPicker ? (
        <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Choose a completed visit to rate</h2>
          <p className="mt-1 text-sm text-muted">
            Open a completed appointment to load both property and agent feedback forms.
          </p>

          {completedAppointments.length > 0 ? (
            <div className="mt-4 grid gap-3">
              {completedAppointments.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/50 px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-foreground">{item.property?.title || "Property visit"}</div>
                    <div className="text-sm text-muted">{formatDateTime(item.start_time)}</div>
                  </div>
                  <Link
                    href={buildFeedbackHrefFromAppointment(item)}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
                  >
                    Rate this visit
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-sm text-muted">
              No completed visits yet. Feedback opens after an appointment is completed.
            </div>
          )}
        </article>
      ) : null}

      {hasFeedbackRequest ? (
        <section id="feedback" className="grid gap-4 lg:grid-cols-2">
          {propertyId ? (
            <RatingWidget
              targetType="properties"
              targetId={propertyId}
              appointmentId={appointmentId || undefined}
              title={`Property Feedback - ${propertyTitle}`}
              className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
            />
          ) : (
            <article className="rounded-2xl border border-border bg-surface p-6 text-sm text-muted shadow-sm">
              Property context is missing from this link. Open your appointment from dashboard and try again.
            </article>
          )}

          {agentId ? (
            <RatingWidget
              targetType="agents"
              targetId={agentId}
              appointmentId={appointmentId || undefined}
              title={`Agent Feedback - ${agentName}`}
              className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
            />
          ) : (
            <article className="rounded-2xl border border-border bg-surface p-6 text-sm text-muted shadow-sm">
              Agent context is missing from this link. Open your appointment from dashboard and try again.
            </article>
          )}
        </section>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-2"
        >
          Back to Dashboard
        </Link>
        <Link
          href="/account"
          className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
        >
          Open Account
        </Link>
      </div>
    </section>
  );
}
