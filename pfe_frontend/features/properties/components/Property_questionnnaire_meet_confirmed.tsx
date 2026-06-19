"use client";

type Props = {
  propertyTitle?: string;
  propertyAddress?: string;
  /** Called when user clicks "Back to property" */
  onBack?: () => void;
  /** Called when user clicks "Browse other properties" */
  onBrowse?: () => void;
  onContinue?: () => void;
};

/**
 * BookingConfirmed
 *
 * Renders as normal document flow — no fixed/absolute positioning.
 * Designed to replace the drawer body content after questionnaire submission.
 * The drawer itself owns the overlay, backdrop, and scroll lock.
 */
export default function BookingConfirmed({
  propertyTitle,
  propertyAddress,
  onBack,
  onBrowse,
  onContinue,

}: Props) {
  return (
    <div className="flex flex-col items-center py-2 text-center">
      {/* Success icon */}
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-50 text-3xl">
        ✓
      </div>

      {/* Heading */}
      <h3 className="text-xl font-semibold tracking-tight text-gray-900">
        You&rsquo;re all set!
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-gray-500">
        Your answers have been submitted. The agent will review them before your
        visit.
      </p>

      {/* Property context pill */}
      {propertyTitle && (
        <div className="mt-5 w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-left">
          <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
            Property
          </div>
          <div className="mt-0.5 text-sm font-semibold text-gray-900">
            {propertyTitle}
          </div>
          {propertyAddress && (
            <div className="mt-0.5 text-xs text-gray-500">{propertyAddress}</div>
          )}
        </div>
      )}

      {/* What happens next */}
      <div className="mt-6 w-full space-y-2.5 text-left">
        <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
          What happens next
        </div>
        <NextStep
          icon="💬"
          title="Check Telegram"
          description="Open the bot link that was sent to you and follow the steps to pick a date."
        />
        <NextStep
          icon="📅"
          title="Appointment confirmed"
          description="You'll receive a confirmation once the agent approves the slot."
        />
        <NextStep
          icon="🔔"
          title="Reminder 24h before"
          description="We'll send you a reminder the day before your visit."
        />
      </div>

      {/* Actions */}


      {(onBack || onBrowse) && (
        <div className="mt-8 flex w-full flex-col gap-2.5">
          {onContinue && (
            <button
                type="button"
                onClick={onContinue}
                className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-brand-2 text-white text-sm font-semibold transition hover:bg-brand-2/90"
            >
                Continue on Telegram
            </button>
          )}

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-11 w-full items-center justify-center rounded-2xl border border-gray-200 bg-white text-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
            >
              Back to property
            </button>
          )}
          {onBrowse && (
            <button
              type="button"
              onClick={onBrowse}
              className="text-sm text-gray-400 transition hover:text-gray-600"
            >
              Browse other properties
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Next step card ───────────────────────────────────────────────────────────

function NextStep({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3">
      <div className="mt-0.5 text-lg leading-none">{icon}</div>
      <div>
        <div className="text-sm font-semibold text-gray-900">{title}</div>
        <div className="mt-0.5 text-xs leading-relaxed text-gray-500">
          {description}
        </div>
      </div>
    </div>
  );
}