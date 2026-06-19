"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import type { Appointment } from "@/lib/models";

type UpdateAppointmentResponse = {
  success?: boolean;
  message?: string;
  data?: Appointment;
};

type EditAppointmentNoteButtonProps = {
  appointmentId: string;
  currentNote?: string | null;
  endpointPath?: "note" | "agent-note";
  addLabel?: string;
  editLabel?: string;
  modalTitle?: string;
  modalDescription?: string;
  placeholder?: string;
};

// Renders the edit appointment note button component.
export default function EditAppointmentNoteButton({
  appointmentId,
  currentNote = null,
  endpointPath = "note",
  addLabel = "Add note",
  editLabel = "Edit note",
  modalTitle,
  modalDescription = "Update your note for this appointment. Clear the text and save if you want to remove it.",
  placeholder = "Write a note for this appointment...",
}: EditAppointmentNoteButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [note, setNote] = useState(currentNote ?? "");

  useEffect(() => {
    if (!open) return;
    setNote(currentNote ?? "");
    setErrorMessage(null);
  }, [open, currentNote]);

  // Handles save.
  const handleSave = async () => {
    setErrorMessage(null);
    setIsPending(true);

    try {
      const trimmed = note.trim();
      const response = await apiFetchClient<UpdateAppointmentResponse>(`/appointments/${appointmentId}/${endpointPath}`, {
        method: "PATCH",
        body: JSON.stringify({
          notes: trimmed ? trimmed : null,
        }),
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to save note.");
      }

      setOpen(false);
      router.refresh();
    } catch (error) {
      const display = toDisplayError(error, "We could not save this note right now. Please try again.", {
        context: "EditAppointmentNoteButton.handleSave",
      });
      setErrorMessage(display.message);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted/20"
      >
        {currentNote ? editLabel : addLabel}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="text-base font-semibold text-foreground">
              {modalTitle ?? (currentNote ? "Edit appointment note" : "Add appointment note")}
            </h3>
            <p className="mt-2 text-sm text-muted">
              {modalDescription}
            </p>

            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 4000))}
              rows={5}
              className="mt-4 w-full rounded-2xl border border-border bg-white px-3 py-2 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-4 focus:ring-brand/15"
              placeholder={placeholder}
            />

            <div className="mt-2 text-right text-xs text-muted">
              {note.length}/4000
            </div>

            {errorMessage ? (
              <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMessage}
              </div>
            ) : null}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isPending}
                className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isPending}
                className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Save note"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
