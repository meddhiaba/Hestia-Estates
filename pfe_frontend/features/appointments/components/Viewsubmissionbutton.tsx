"use client";

import { useState, useEffect, useCallback } from "react";
import type { QuestionType } from "@/lib/models";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FormattedAnswer {
  id: string;
  question_id: string;
  question_text: string | null;
  question_type: QuestionType | null;
  text_value?: string;
  selected_option_id?: string;
  selected_option_text?: string | null;
  selected_options_ids?: string[];
  selected_options?: { id: string; text: string }[];
}

interface SubmissionData {
  id: string;
  client: {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
  };
  appointment: {
    id: string;
    start_time: string;
    status: string;
  } | null;
  property_id: string;
  created_at: string;
  answers: FormattedAnswer[];
}

interface ViewSubmissionButtonProps {
  questionnaireId: string;
  submissionId: string;
  clientName?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getQuestionTypeMeta(type: QuestionType | null) {
  switch (type) {
    case "SINGLE_CHOICE":
      return { label: "Single choice", classes: "border-sky-200 bg-sky-50 text-sky-700", icon: "◉" };
    case "MULTIPLE_CHOICE":
      return { label: "Multiple choice", classes: "border-violet-200 bg-violet-50 text-violet-700", icon: "☑" };
    case "TEXTAREA":
      return { label: "Long text", classes: "border-amber-200 bg-amber-50 text-amber-700", icon: "¶" };
    case "TEXT":
    default:
      return { label: "Short text", classes: "border-gray-200 bg-gray-100 text-gray-600", icon: "T" };
  }
}

// Formats date.
function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

// ─── Answer card — mirrors DisplayQuestion exactly, adds filled answer section ─

function SubmittedAnswerCard({
  answer,
  index,
}: {
  answer: FormattedAnswer;
  index: number;
}) {
  const meta = getQuestionTypeMeta(answer.question_type);
  const isChoice =
    answer.question_type === "SINGLE_CHOICE" ||
    answer.question_type === "MULTIPLE_CHOICE";
  const isText =
    answer.question_type === "TEXT" || answer.question_type === "TEXTAREA";

  return (
    // Outer card — identical border/bg/radius to DisplayQuestion's <li>
    <li className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">

      {/* ── Question row — pixel-for-pixel match with DisplayQuestion ── */}
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-500">
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}
            >
              {meta.icon}&nbsp;{meta.label}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold leading-snug text-gray-900">
            {answer.question_text ?? "—"}
          </p>
        </div>
      </div>

      {/* ── Submitted answer section (replaces the placeholder) ── */}
      <div className="border-t border-gray-200 bg-white px-5 py-4">
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
          Client&apos;s answer
        </div>

        {/* TEXT / TEXTAREA */}
        {isText && (
          <div
            className={`rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 ${
              answer.question_type === "TEXTAREA" ? "min-h-[72px] whitespace-pre-wrap" : ""
            }`}
          >
            {answer.text_value?.trim() ? (
              answer.text_value
            ) : (
              <span className="italic text-gray-400">No answer provided</span>
            )}
          </div>
        )}

        {/* SINGLE_CHOICE */}
        {isChoice && answer.question_type === "SINGLE_CHOICE" && (
          <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 ring-1 ring-sky-100">
            <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-sky-500 bg-sky-500">
              <div className="h-1.5 w-1.5 rounded-full bg-white" />
            </div>
            <span className="text-sm font-medium text-sky-900">
              {answer.selected_option_text ?? (
                <span className="italic text-gray-400">No selection</span>
              )}
            </span>
          </div>
        )}

        {/* MULTIPLE_CHOICE */}
        {isChoice && answer.question_type === "MULTIPLE_CHOICE" && (
          <div className="flex flex-wrap gap-2">
            {answer.selected_options && answer.selected_options.length > 0 ? (
              answer.selected_options.map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 ring-1 ring-violet-100"
                >
                  <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 border-violet-500 bg-violet-500">
                    <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 10 10" fill="none">
                      <path
                        d="M1.5 5L4 7.5L8.5 2.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="text-sm font-medium text-violet-900">{opt.text}</span>
                </div>
              ))
            ) : (
              <span className="italic text-sm text-gray-400">No selections</span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

// ─── Drawer ───────────────────────────────────────────────────────────────────

function SubmissionDrawer({
  open,
  onClose,
  questionnaireId,
  submissionId,
}: {
  open: boolean;
  onClose: () => void;
  questionnaireId: string;
  submissionId: string;
}) {
  const [data, setData] = useState<SubmissionData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSubmission = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res =  await apiFetchClient<{ success: boolean; data: SubmissionData }>(`/questionnaires/${questionnaireId}/submissions/${submissionId}`,{method: "GET"});
      setData(res.data);
    } catch (e: unknown) {
      const display = toDisplayError(e, "We could not load this submission right now. Please try again.", {
        context: "ViewSubmissionButton.fetchSubmission",
      });
      setError(display.message);
    } finally {
      setLoading(false);
    }
  }, [questionnaireId, submissionId]);

  useEffect(() => {
    if (open && !data && !loading) fetchSubmission();
  }, [open, data, loading, fetchSubmission]);

  useEffect(() => {
    if (!open) return;
    // Handles handler.
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`vqb-backdrop ${open ? "vqb-backdrop-open" : "vqb-backdrop-closed"}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        className={`vqb-drawer ${open ? "vqb-drawer-open" : "vqb-drawer-closed"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Questionnaire submission"
      >
        {/* Handle bar (mobile) */}
        <div className="vqb-handle-wrap" onClick={onClose}>
          <div className="vqb-handle" />
        </div>

        {/* Sticky header — matches PropertyQuestionnaire's header style */}
        <div className="vqb-drawer-header">
          <div className="vqb-drawer-header-inner">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400 mb-1">
                Questionnaire
              </div>
              <h2 className="text-lg font-semibold tracking-tight text-gray-900">
                {data
                  ? `${data.client.first_name} ${data.client.last_name}'s responses`
                  : "Loading…"}
              </h2>
              {data && (
                <p className="mt-1 text-sm leading-relaxed text-gray-500">
                  Submitted {formatDate(data.created_at)}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1.5">
              {data && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Submitted
                </span>
              )}
              {data && (
                <span className="text-xs text-gray-400">
                  {data.answers.length} answer{data.answers.length !== 1 ? "s" : ""}
                </span>
              )}
              <button
                className="mt-1 flex items-center justify-center w-8 h-8 rounded-xl border border-gray-200 bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition"
                onClick={onClose}
                aria-label="Close"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="vqb-drawer-body">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="vqb-spinner" />
              <p className="text-sm text-gray-400">Loading responses…</p>
            </div>
          )}

          {error && !loading && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-400">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <circle cx="9" cy="9" r="8" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M9 5v5M9 12v.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
              <p className="text-sm text-gray-500 max-w-[200px]">{error}</p>
              <button
                onClick={fetchSubmission}
                className="rounded-full border border-gray-200 bg-gray-50 px-4 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition"
              >
                Try again
              </button>
            </div>
          )}

          {data && !loading && (
            /* ── Same wrapper shape as PropertyQuestionnaire's main div ── */
            <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
              {data.answers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 py-10 text-center">
                  <div className="text-sm font-medium text-gray-500">
                    No answers were recorded for this submission.
                  </div>
                </div>
              ) : (
                /* ── Same <ol> structure as PropertyQuestionnaire ── */
                <ol className="space-y-3">
                  {data.answers.map((answer, idx) => (
                    <SubmittedAnswerCard key={answer.id} answer={answer} index={idx} />
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        .vqb-backdrop {
          position: fixed; inset: 0; z-index: 40;
          background: rgba(0,0,0,0.35);
          backdrop-filter: blur(2px);
          transition: opacity 300ms ease, visibility 300ms ease;
        }
        .vqb-backdrop-open  { opacity: 1; visibility: visible; }
        .vqb-backdrop-closed { opacity: 0; visibility: hidden; pointer-events: none; }

        .vqb-drawer {
          position: fixed; bottom: 0; left: 0; right: 0; z-index: 50;
          max-height: 82vh;
          display: flex; flex-direction: column;
          border-radius: 28px 28px 0 0;
          background: #f9fafb;
          box-shadow: 0 -8px 40px rgba(0,0,0,0.12);
          transition: transform 340ms cubic-bezier(0.32,0.72,0,1);
          overflow: hidden;
        }
        @media (min-width: 640px) {
          .vqb-drawer {
            left: auto; right: 0; top: 0; bottom: 0;
            width: min(520px, 100vw); max-height: 100vh;
            border-radius: 24px 0 0 24px;
            box-shadow: -8px 0 40px rgba(0,0,0,0.10);
          }
          .vqb-drawer-open  { transform: translateX(0); }
          .vqb-drawer-closed { transform: translateX(100%); }
        }
        .vqb-drawer-open  { transform: translateY(0); }
        .vqb-drawer-closed { transform: translateY(100%); }

        .vqb-handle-wrap {
          display: flex; justify-content: center;
          padding: 12px 0 6px; cursor: pointer;
        }
        @media (min-width: 640px) { .vqb-handle-wrap { display: none; } }
        .vqb-handle {
          width: 36px; height: 4px;
          border-radius: 9999px; background: #e5e7eb;
        }

        .vqb-drawer-header {
          flex-shrink: 0;
          border-bottom: 1px solid #f3f4f6;
          background: #ffffff;
          padding: 16px 20px 18px;
        }
        .vqb-drawer-header-inner {
          display: flex; align-items: flex-start;
          justify-content: space-between; gap: 12px;
        }

        .vqb-drawer-body {
          flex: 1; overflow-y: auto;
          padding: 16px 16px 32px;
        }
        .vqb-drawer-body::-webkit-scrollbar { width: 0; }

        .vqb-spinner {
          width: 26px; height: 26px;
          border: 2.5px solid #e5e7eb;
          border-top-color: #9ca3af;
          border-radius: 50%;
          animation: vqbSpin 700ms linear infinite;
        }
        @keyframes vqbSpin { to { transform: rotate(360deg); } }
      `}</style>
    </>
  );
}

// ─── Trigger button ───────────────────────────────────────────────────────────

export default function ViewSubmissionButton({
  questionnaireId,
  submissionId,
  clientName,
}: ViewSubmissionButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="vqb-trigger-btn"
        aria-label="View questionnaire response"
      >
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path
            d="M6.5 1C3.46 1 1 3.46 1 6.5S3.46 12 6.5 12 12 9.54 12 6.5 9.54 1 6.5 1Z"
            stroke="currentColor" strokeWidth="1.3"
          />
          <path
            d="M6.5 5.5v4M6.5 3.5v.5"
            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
          />
        </svg>
        {clientName ? `${clientName.split(" ")[0]}'s answers` : "View answers"}

        <style>{`
          .vqb-trigger-btn {
            display: inline-flex; align-items: center; gap: 5px;
            padding: 4px 10px 4px 8px;
            border-radius: 9999px;
            border: 1px solid #e0e7ff;
            background: #eef2ff; color: #4338ca;
            font-size: 11px; font-weight: 600;
            cursor: pointer; white-space: nowrap;
            transition: background 150ms, border-color 150ms, color 150ms, transform 100ms;
            letter-spacing: 0.01em;
          }
          .vqb-trigger-btn:hover {
            background: #e0e7ff; border-color: #c7d2fe; color: #3730a3;
          }
          .vqb-trigger-btn:active { transform: scale(0.97); }
        `}</style>
      </button>

      <SubmissionDrawer
        open={open}
        onClose={() => setOpen(false)}
        questionnaireId={questionnaireId}
        submissionId={submissionId}
      />
    </>
  );
}
