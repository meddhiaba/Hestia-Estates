"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetchClient } from "@/lib/api/client";
import type { Questionnaire } from "@/lib/models";
import PropertyQuestionnaire, { QuestionnaireSubmissionPayload } from "./Propertyquestionnaire";
import TelegramConsentModal from "./TelegramConsentModal";
import BookingConfirmed from "./Property_questionnnaire_meet_confirmed";

// ─── Types ────────────────────────────────────────────────────────────────────

type Step = "consent" | "questions" | "confirmation";

interface Props {
  open: boolean;
  onClose: () => void;
  questionnaire: Questionnaire;
  propertyId: string;
  initialAlreadySubmitted?: boolean;
  propertyTitle?: string;
  propertyAddress?: string;
  onSubmitSuccess: () => void;
  onBack?: () => void;
  onBrowse?: () => void;
}

// ─── Header config per step ───────────────────────────────────────────────────

function getHeader(step: Step, questionCount: number, alreadySubmitted: boolean) {
  if (step === "questions" && alreadySubmitted) {
    return {
      subtitle: "Before your visit",
      title: "You already have an upcoming visit",
      badge: undefined,
    };
  }
  switch (step) {
    case "consent":
      return { subtitle: "Before your visit", title: "Telegram consent", badge: undefined };
    case "questions":
      return {
        subtitle: "Before your visit",
        title: "A few quick questions",
        badge: `${questionCount} question${questionCount !== 1 ? "s" : ""}`,
      };
    case "confirmation":
      return { subtitle: "Submission complete", title: "You're all set", badge: undefined };
  }
}

// Handles extract error status code.
function extractErrorStatusCode(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  if (!("status" in error)) return null;

  // Handles status.
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

// Returns friendly questionnaire submit error.
function getFriendlyQuestionnaireSubmitError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const lower = message.toLowerCase();
  const status = extractErrorStatusCode(error);

  if (
    status === 409 ||
    message.includes("409") ||
    lower.includes("already") ||
    lower.includes("upcoming appointment")
  ) {
    return "You already have an upcoming visit for this property.";
  }

  if (status === 401 || message.includes("401") || lower.includes("unauthorized")) {
    return "Please log in before submitting the questionnaire.";
  }

  if (status === 403 || message.includes("403") || lower.includes("forbidden")) {
    return "You do not have permission to submit this questionnaire.";
  }

  if (status === 400 || message.includes("400") || lower.includes("validation")) {
    return "Some answers are missing or invalid. Please review the questionnaire and try again.";
  }

  if (lower.includes("network") || lower.includes("fetch")) {
    return "We could not submit your answers. Please check your connection and try again.";
  }

  return "We could not submit your answers right now. Please try again.";
}

// ─── Already submitted UI ─────────────────────────────────────────────────────

function AlreadySubmittedCard({ onSkip }: { onSkip: () => void }) {
  return (
    <div className="flex flex-col items-center gap-6 px-2 py-8 text-center">
      {/* Icon */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-emerald-50" />
        <div className="absolute inset-2 rounded-full border-2 border-emerald-200 bg-white" />
        <svg
          className="relative z-10 h-8 w-8 text-emerald-500"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M9 12.5L11.5 15L15.5 9.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Text */}
      <div className="space-y-2">
        <h3 className="text-base font-semibold text-gray-900">
          You already have an upcoming visit
        </h3>
        <p className="text-sm leading-relaxed text-gray-500">
          You already have an active appointment for this property. You do not need to answer the
          questionnaire again.
        </p>
      </div>

      {/* Divider */}
      <div className="w-full border-t border-gray-100" />

      {/* Info pill */}
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <svg className="h-4 w-4 shrink-0 text-emerald-500" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 7v4M8 5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <p className="text-xs font-medium text-emerald-700">
          You can continue to Telegram to manage or continue your visit request.
        </p>
      </div>

      {/* CTA */}
      <button
        type="button"
        onClick={onSkip}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-gray-900 bg-gray-900 px-6 text-sm font-semibold text-white transition hover:bg-gray-700 active:scale-[0.98]"
      >
        Continue to Telegram
        <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
          <path
            d="M3 8h10M9 4l4 4-4 4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function QuestionnaireDrawer({
  open,
  onClose,
  questionnaire,
  propertyId,
  initialAlreadySubmitted = false,
  propertyTitle,
  propertyAddress,
  onSubmitSuccess,
  onBack,
  onBrowse,
}: Props) {
  const [step, setStep] = useState<Step>("consent");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const hasQuestionnaire = Boolean(questionnaire && questionnaire.questions?.length);

  // Reset state + body scroll lock
  useEffect(() => {
    if (open) {
      setSubmitError(null);
      setSubmitting(false);
      const shouldSkipQuestionnaire = Boolean(initialAlreadySubmitted);
      setAlreadySubmitted(shouldSkipQuestionnaire);
      setStep(shouldSkipQuestionnaire ? "questions" : "consent");
      document.body.style.overflow = "hidden";
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, initialAlreadySubmitted]);

  useEffect(() => {
    if (!open) return;
    // Handles handler.
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  async function handleSubmit(payload: QuestionnaireSubmissionPayload) {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await apiFetchClient(`/questionnaires/${payload.questionnaire_id}/submissions`, {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          answers: payload.answers,
        }),
      });
      setStep("confirmation");
    } catch (e) {
      const message = e instanceof Error ? e.message.toLowerCase() : "";
      const status = extractErrorStatusCode(e);
      const isConflict =
        status === 409 ||
        (e instanceof Error &&
          (e.message.includes("409") ||
            message.includes("already") ||
            message.includes("upcoming appointment")));

      if (isConflict) {
        setAlreadySubmitted(true);
        setStep("questions");
        setSubmitError(null);
      } else {
        setSubmitError(getFriendlyQuestionnaireSubmitError(e));
      }

      throw e;
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Derived ───────────────────────────────────────────────────────────────

  const questionCount = questionnaire.questions.length;
  const header = getHeader(step, questionCount, alreadySubmitted);

  const stepIndicators = hasQuestionnaire
    ? [
        { number: 1, label: "Consent",       done: step !== "consent",       active: step === "consent" },
        { number: 2, label: "Questions",      done: step === "confirmation",  active: step === "questions" },
        { number: 3, label: "Confirmation",   done: false,                    active: step === "confirmation" },
      ]
    : [
        { number: 1, label: "Consent",        done: step !== "consent",       active: step === "consent" },
        { number: 2, label: "Confirmation",   done: false,                    active: step === "confirmation" },
      ];

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Drawer panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Property questionnaire"
        className={`fixed bottom-0 right-0 z-50 flex w-full flex-col bg-white shadow-2xl transition-transform duration-300 ease-out
          rounded-t-[28px] max-h-[92dvh]
          sm:inset-y-0 sm:top-0 sm:h-full sm:max-w-md sm:rounded-none sm:rounded-l-[28px] sm:max-h-full
          ${open ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full"}`}
      >
        {/* Drag handle — mobile only */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-gray-200" />
        </div>

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">
              {header.subtitle}
            </div>
            <h2 className="mt-0.5 text-base font-semibold text-gray-900">
              {header.title}
            </h2>
            {header.badge && (
              <span className="mt-1 inline-block rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-500">
                {header.badge}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-400 transition hover:border-gray-300 hover:text-gray-700"
          >
            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex shrink-0 items-center gap-2 border-b border-gray-100 px-5 py-3">
          {stepIndicators.map((s, i) => (
            <div key={s.number} className="flex items-center gap-2">
              <DrawerStep {...s} />
              {i < stepIndicators.length - 1 && <div className="h-px w-5 bg-gray-200" />}
            </div>
          ))}
        </div>

        {/* Scrollable body */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-5">

          {/* Step 1 — Consent */}
          {step === "consent" && (
            <TelegramConsentModal
              onAccept={() => {
                if (hasQuestionnaire) setStep("questions");
                else setStep("confirmation");
              }}
              onDecline={onClose}
            />
          )}

          {/* Step 2 — Questions or Already Submitted */}
          {step === "questions" && (
            <>
              {alreadySubmitted ? (
                <AlreadySubmittedCard
                  onSkip={() => {
                    onSubmitSuccess();
                    onClose();
                  }}
                />
              ) : (
                <>
                  {hasQuestionnaire && (
                    <PropertyQuestionnaire
                      mode="answer"
                      questionnaire={questionnaire}
                      hasQuestionnaire
                      onSubmit={handleSubmit}
                      isSubmitting={submitting}
                    />
                  )}
                  {submitError && (
                    <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {submitError}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Step 3 — Confirmation */}
          {step === "confirmation" && (
            <BookingConfirmed
              propertyTitle={propertyTitle}
              propertyAddress={propertyAddress}
              onBack={onBack}
              onBrowse={onBrowse}
              onContinue={() => {
                onSubmitSuccess();
                onClose();
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}

// ─── Step badge ───────────────────────────────────────────────────────────────

function DrawerStep({
  number,
  label,
  done = false,
  active = false,
}: {
  number: number;
  label: string;
  done?: boolean;
  active?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold transition ${
          done
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : active
            ? "border-gray-900 bg-gray-900 text-white"
            : "border-gray-200 bg-white text-gray-400"
        }`}
      >
        {done ? "✓" : number}
      </div>
      <span
        className={`text-[11px] font-semibold ${
          active ? "text-gray-900" : done ? "text-emerald-700" : "text-gray-400"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

