"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { cancelAppointment } from "@/features/appointments/calendar/appointments.client";
import { toDisplayError } from "@/lib/api/error-display";

type CancelAppointmentButtonProps = {
  appointmentId: string;
};

// Renders the cancel appointment button component.
export default function CancelAppointmentButton({
  appointmentId,
}: CancelAppointmentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  // Handles confirm.
  const handleConfirm = async () => {
    setErrorMessage(null);
    setIsPending(true);

    try {
      const result = await cancelAppointment(appointmentId);

      if (!result?.success) {
        throw new Error(result?.message || "Unable to cancel appointment");
      }

      setOpen(false);
      router.refresh();
    } catch (error) {
      const display = toDisplayError(error, "We could not cancel this appointment right now. Please try again.", {
        context: "CancelAppointmentButton.handleConfirm",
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
        className="rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 shadow-sm transition hover:border-red-300 hover:bg-red-50"
      >
        Cancel
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="text-base font-semibold text-foreground">Cancel appointment</h3>
            <p className="mt-2 text-sm text-muted">
              This appointment will be cancelled. The client will receive a cancellation email if notifications are configured correctly.
            </p>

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
                Keep appointment
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isPending}
                className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? "Cancelling..." : "Yes, cancel it"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
