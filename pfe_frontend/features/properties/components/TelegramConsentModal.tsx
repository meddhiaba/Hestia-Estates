"use client";

import { useEffect, useState } from "react";

type Props = {
  onAccept: () => void;
  onDecline: () => void;
};

/**
 * TelegramConsentModal
 *
 * Renders as normal document flow — no fixed/absolute positioning.
 * Designed to sit inside a scrollable drawer body as the first step.
 * The drawer itself owns the overlay, backdrop, and scroll lock.
 */
export default function TelegramConsentModal({ onAccept, onDecline }: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (!detailsOpen) return;

    // Handles on key down.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setDetailsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [detailsOpen]);

  return (
    <>
      <div className="flex flex-col gap-5">
        {/* Icon */}
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50">
          <i className="fa-brands fa-telegram text-xl text-sky-500" />
        </div>

        {/* Heading + body */}
        <div className="space-y-2">
          <h3 className="text-base font-semibold text-gray-900">
            Telegram Data Consent
          </h3>
          <p className="text-sm leading-relaxed text-gray-500">
            To schedule your visit via Telegram, we need to access some basic
            information from your Telegram account.
          </p>
          <p className="text-xs leading-relaxed text-gray-400">
            This may include your username, chat ID, and interaction data required
            to manage your appointment.
          </p>
        </div>

        {/* Learn more */}
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="w-fit text-left text-xs font-medium text-brand underline underline-offset-2 transition hover:no-underline"
        >
          Learn more about what we collect
        </button>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onDecline}
            className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-gray-200 text-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-brand-2 text-sm font-semibold text-white transition hover:bg-brand-2/90"
          >
            I Agree
          </button>
        </div>
      </div>

      {detailsOpen ? (
        <div
          className="fixed inset-y-0 left-[calc(100%-100vw)] z-[70] flex w-screen items-center justify-center bg-black/40 p-4 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Telegram data usage details"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setDetailsOpen(false);
            }
          }}
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-heading text-2xl text-foreground">Telegram Data Usage</h3>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted transition hover:bg-surface-2 hover:text-foreground"
                aria-label="Close details"
              >
                <i className="fa-solid fa-xmark text-sm" aria-hidden="true" />
              </button>
            </div>

            <section className="mt-4 space-y-4 text-sm text-muted">
              <p>
                When you use Telegram to schedule a visit, we collect only the
                information necessary to facilitate the appointment.
              </p>

              <h4 className="font-heading text-lg text-foreground">What we collect</h4>
              <ul className="list-disc pl-5 space-y-1">
                <li>Your Telegram chat ID</li>
                <li>Your Telegram username (if available)</li>
                <li>Messages exchanged for scheduling</li>
              </ul>

              <h4 className="font-heading text-lg text-foreground">Why we collect it</h4>
              <ul className="list-disc pl-5 space-y-1">
                <li>To create and manage your appointment</li>
                <li>To allow communication with the agent</li>
                <li>To ensure proper booking confirmation</li>
              </ul>

              <h4 className="font-heading text-lg text-foreground">Data protection</h4>
              <p>
                Your data is handled securely and is not shared with third parties
                outside of the scheduling process.
              </p>
            </section>
          </div>
        </div>
      ) : null}
    </>
  );
}

