"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { completeAppointment } from "@/features/appointments/calendar/appointments.client";
import { toDisplayError } from "@/lib/api/error-display";

type CompleteAppointmentButtonProps = {
  appointmentId: string;
  startTime: string;
  endTime: string;
};

// Renders the agent complete appointment action.
export default function CompleteAppointmentButton({
  appointmentId,
  startTime,
  endTime,
}: CompleteAppointmentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) {
      setNote("");
      setErrorMessage(null);
    }
  }, [open]);

  const startMs = useMemo(() => new Date(startTime).getTime(), [startTime]);
  const endMs = useMemo(() => new Date(endTime).getTime(), [endTime]);
  const canOpen = Number.isFinite(startMs) && now >= startMs;
  const isInProgress = canOpen && now < endMs;

  if (!canOpen) {
    return null;
  }

  async function handleConfirm() {
    const trimmedNote = note.trim();

    if (isInProgress && !trimmedNote) {
      setErrorMessage("Add a note explaining why you are completing this appointment before its end time.");
      return;
    }

    setIsPending(true);
    setErrorMessage(null);

    try {
      const response = await completeAppointment(appointmentId, isInProgress ? trimmedNote : null);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to complete appointment.");
      }

      setOpen(false);
      router.refresh();
    } catch (error) {
      const display = toDisplayError(error, "We could not mark this appointment as completed right now.", {
        context: "CompleteAppointmentButton.handleConfirm",
      });
      setErrorMessage(display.message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-100"
      >
        Mark completed
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="text-base font-semibold text-foreground">Complete appointment</h3>
            <p className="mt-2 text-sm text-muted">
              {isInProgress
                ? "This appointment is still in progress. Add a note for the admin before you complete it early."
                : "This appointment time has already passed. Confirm if you want to mark it as completed."}
            </p>

            {isInProgress ? (
              <>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value.slice(0, 4000))}
                  rows={5}
                  className="mt-4 w-full rounded-2xl border border-border bg-white px-3 py-2 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-4 focus:ring-brand/15"
                  placeholder="Explain why you are completing this appointment before the scheduled end..."
                />
                <div className="mt-2 text-right text-xs text-muted">{note.length}/4000</div>
              </>
            ) : null}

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
                onClick={handleConfirm}
                disabled={isPending}
                className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Confirm completion"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
