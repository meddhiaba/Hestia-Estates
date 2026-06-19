"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import ViewSubmissionButton from "@/features/appointments/components/Viewsubmissionbutton";
import type { CalendarAppointmentItem } from "@/features/appointments/calendar/types";
import { formatTime } from "@/features/appointments/calendar/utils";
import { appointmentStatusLabel } from "@/lib/labels";

import CancelAppointmentButton from "./CancelAppointmentButton";
import CompleteAppointmentButton from "./CompleteAppointmentButton";
import EditAppointmentNoteButton from "./EditAppointmentNoteButton";

type CalendarEventCardProps = {
  event: CalendarAppointmentItem;
  compact?: boolean;
  showAgent?: boolean;
  allowCancelAppointment?: boolean;
  allowEditAppointmentNote?: boolean;
  allowEditAgentNote?: boolean;
  allowCompleteAppointment?: boolean;
  editHref?: string | null;
};

const INTERACTIVE_SELECTOR =
  "a,button,input,select,textarea,[role='button'],[data-prevent-appointment-open='true']";

// Returns status badge classes.
function getStatusBadgeClasses(status: CalendarAppointmentItem["status"]) {
  switch (status) {
    case "CONFIRMED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "CANCELLED":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "COMPLETED":
      return "border-slate-200 bg-slate-100 text-slate-700";
    case "SCHEDULED":
    default:
      return "border-blue-200 bg-blue-50 text-blue-700";
  }
}

// Returns status accent classes.
function getStatusAccentClasses(status: CalendarAppointmentItem["status"]) {
  switch (status) {
    case "CONFIRMED":
      return "border-l-emerald-400";
    case "CANCELLED":
      return "border-l-rose-400";
    case "COMPLETED":
      return "border-l-slate-400";
    case "SCHEDULED":
    default:
      return "border-l-blue-400";
  }
}

// Returns the note block if a value exists.
function NoteSection({ title, value }: { title: string; value?: string | null }) {
  if (!value) return null;

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-3">
      <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">{title}</div>
      <p className="mt-1 break-words text-sm leading-6 text-gray-700">{value}</p>
    </div>
  );
}

// Renders the calendar event card component.
export default function CalendarEventCard({
  event,
  compact = false,
  showAgent = true,
  allowCancelAppointment = false,
  allowEditAppointmentNote = false,
  allowEditAgentNote = false,
  allowCompleteAppointment = false,
  editHref = null,
}: CalendarEventCardProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const hasSubmission = !!event.questionnaire_submission_id && !!event.questionnaire_id;
  const canCancelAppointment =
    allowCancelAppointment &&
    !compact &&
    (event.status === "SCHEDULED" || event.status === "CONFIRMED");
  const canEditAppointmentNote =
    allowEditAppointmentNote &&
    !compact &&
    event.status !== "COMPLETED" &&
    event.status !== "CANCELLED";
  const canEditAgentNote = allowEditAgentNote && !compact;
  const canCompleteAppointment =
    allowCompleteAppointment &&
    !compact &&
    (event.status === "SCHEDULED" || event.status === "CONFIRMED") &&
    new Date(event.start).getTime() <= currentTime;
  const statusLabel = appointmentStatusLabel[event.status] || event.status;
  const timeRange = `${formatTime(event.start)} - ${formatTime(event.end)}`;
  const appointmentDate = useMemo(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(event.start)),
    [event.start],
  );
  const clientNoteTitle = canEditAppointmentNote ? "Your note" : "Client note";

  // Handles is interactive target.
  function isInteractiveTarget(target: EventTarget | null) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest(INTERACTIVE_SELECTOR));
  }

  // Handles open details.
  function openDetails() {
    setIsDetailsOpen(true);
  }

  // Handles close details.
  function closeDetails() {
    setIsDetailsOpen(false);
  }

  // Handles on card click.
  function onCardClick(eventArg: MouseEvent<HTMLDivElement>) {
    if (isInteractiveTarget(eventArg.target)) return;
    openDetails();
  }

  // Handles on card key down.
  function onCardKeyDown(eventArg: KeyboardEvent<HTMLDivElement>) {
    if (eventArg.key !== "Enter" && eventArg.key !== " ") return;
    if (isInteractiveTarget(eventArg.target)) return;
    eventArg.preventDefault();
    openDetails();
  }

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isDetailsOpen) return;

    // Handles on key down.
    function onKeyDown(eventArg: globalThis.KeyboardEvent) {
      if (eventArg.key === "Escape") {
        setIsDetailsOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDetailsOpen]);

  function renderActions(withDataPreventAttribute = false) {
    if (
      !hasSubmission &&
      !canCancelAppointment &&
      !canEditAppointmentNote &&
      !canEditAgentNote &&
      !canCompleteAppointment &&
      !editHref
    ) {
      return null;
    }

    return (
      <div className="flex min-w-0 flex-wrap items-start gap-2 border-t border-gray-100 pt-3">
        {hasSubmission ? (
          <div
            className="min-w-0 max-w-full overflow-x-auto"
            data-prevent-appointment-open={withDataPreventAttribute ? "true" : undefined}
          >
            <ViewSubmissionButton
              questionnaireId={event.questionnaire_id!}
              submissionId={event.questionnaire_submission_id!}
              clientName={event.clientName}
            />
          </div>
        ) : null}

        <div
          className="flex flex-wrap gap-2 sm:ml-auto"
          data-prevent-appointment-open={withDataPreventAttribute ? "true" : undefined}
        >
          {editHref ? (
            <Link
              href={editHref}
              prefetch={false}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              Edit appointment
            </Link>
          ) : null}
          {canEditAppointmentNote ? (
            <EditAppointmentNoteButton
              appointmentId={event.id}
              currentNote={event.client_note ?? event.notes ?? null}
              modalDescription="This note helps the team prepare for your visit."
            />
          ) : null}
          {canEditAgentNote ? (
            <EditAppointmentNoteButton
              appointmentId={event.id}
              currentNote={event.agent_note ?? null}
              endpointPath="agent-note"
              addLabel="Add my note"
              editLabel="Edit my note"
              modalTitle={event.agent_note ? "Edit agent note" : "Add agent note"}
              modalDescription="Only your note can be changed here. The client note stays read-only for agents. Clear the text and save if you want to remove your note."
              placeholder="Write a private note for admin follow-up..."
            />
          ) : null}
          {canCompleteAppointment ? (
            <CompleteAppointmentButton
              appointmentId={event.id}
              startTime={event.start}
              endTime={event.end}
            />
          ) : null}
          {canCancelAppointment ? <CancelAppointmentButton appointmentId={event.id} /> : null}
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className={`min-w-0 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white text-xs shadow-sm ${
          compact ? "cursor-pointer p-2" : "cursor-pointer border-l-4 p-4"
        } ${getStatusAccentClasses(event.status)}`}
        onClick={onCardClick}
        onKeyDown={onCardKeyDown}
        tabIndex={compact ? 0 : -1}
        role={compact ? "button" : undefined}
        aria-haspopup={compact ? "dialog" : undefined}
        aria-label={`Open appointment details for ${event.propertyTitle}`}
      >
        {compact ? (
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="truncate text-xs font-semibold text-gray-900">{event.propertyTitle}</div>
              <div className="truncate text-[11px] text-gray-600">{timeRange}</div>
            </div>
            <span
              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${getStatusBadgeClasses(event.status)}`}
            >
              {statusLabel}
            </span>
          </div>
        ) : (
          <div className="min-w-0 space-y-4">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-500">Property</div>
                <div className="break-words text-sm font-semibold text-gray-900">{event.propertyTitle}</div>
              </div>

              <span
                className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${getStatusBadgeClasses(event.status)}`}
              >
                {statusLabel}
              </span>
            </div>

            <div
              className={`grid min-w-0 gap-2.5 ${showAgent ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}
            >
              <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Time</div>
                <div className="mt-1 break-words text-sm font-semibold text-gray-900">{timeRange}</div>
              </div>
              <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Client</div>
                <div className="mt-1 break-words text-sm font-medium text-gray-800">{event.clientName}</div>
              </div>
              {showAgent ? (
                <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Agent</div>
                  <div className="mt-1 break-words text-sm font-medium text-gray-800">{event.agentName}</div>
                </div>
              ) : null}
            </div>

            <NoteSection title={clientNoteTitle} value={event.client_note ?? event.notes} />
            <NoteSection title="Agent note" value={event.agent_note} />

            {renderActions(true)}
          </div>
        )}
      </div>

      {isDetailsOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-3 sm:p-6"
          onClick={closeDetails}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Appointment details"
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-gray-200 bg-white shadow-2xl"
            onClick={(eventArg) => eventArg.stopPropagation()}
          >
            <div className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500">Appointment</p>
                  <h3 className="text-base font-semibold text-gray-900">Appointment details</h3>
                  <p className="text-xs text-gray-500">{appointmentDate}</p>
                </div>
                <div className="flex items-center gap-2" data-prevent-appointment-open="true">
                  {editHref ? (
                    <Link
                      href={editHref}
                      prefetch={false}
                      className="inline-flex h-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      Edit
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={closeDetails}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50"
                    aria-label="Close appointment details"
                  >
                    <i className="fa-solid fa-xmark" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div
              className={`border-l-4 bg-gradient-to-b from-white to-gray-50/30 p-4 text-xs sm:p-5 ${getStatusAccentClasses(event.status)}`}
            >
              <div className="mb-4 grid gap-2.5 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:grid-cols-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Appointment ID</div>
                  <div className="mt-1 break-all text-sm text-gray-800">{event.id}</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Time</div>
                  <div className="mt-1 text-sm text-gray-800">{timeRange}</div>
                </div>
              </div>

              <div className="min-w-0 space-y-4">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-gray-500">Property</div>
                    <div className="break-words text-sm font-semibold text-gray-900">{event.propertyTitle}</div>
                  </div>

                  <span
                    className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${getStatusBadgeClasses(event.status)}`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <div
                  className={`grid min-w-0 gap-2.5 ${showAgent ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}
                >
                  <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                    <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Time</div>
                    <div className="mt-1 break-words text-sm font-semibold text-gray-900">{timeRange}</div>
                  </div>
                  <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                    <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Client</div>
                    <div className="mt-1 break-words text-sm font-medium text-gray-800">{event.clientName}</div>
                  </div>
                  {showAgent ? (
                    <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/80 p-2.5">
                      <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-gray-500">Agent</div>
                      <div className="mt-1 break-words text-sm font-medium text-gray-800">{event.agentName}</div>
                    </div>
                  ) : null}
                </div>

                <NoteSection title={clientNoteTitle} value={event.client_note ?? event.notes} />
                <NoteSection title="Agent note" value={event.agent_note} />

                {renderActions(false)}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
