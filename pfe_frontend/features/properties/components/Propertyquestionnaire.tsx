"use client";

import { useState, useCallback } from "react";
import type { Questionnaire, Question, QuestionType } from "@/lib/models";

// ─── Answer state shape ───────────────────────────────────────────────────────

export interface AnswerState {
  /** For TEXT / TEXTAREA */
  text_value?: string;
  /** For SINGLE_CHOICE — one option id */
  selected_option_id?: string;
  /** For MULTIPLE_CHOICE — array of option ids */
  selected_options_ids?: string[];
}

export type AnswersMap = Record<string, AnswerState>; // keyed by question.id

// ─── Submission payload ───────────────────────────────────────────────────────

export interface QuestionnaireSubmissionPayload {
  questionnaire_id: string;
  answers: Array<{
    question_id: string;
    text_value?: string;
    selected_option_id?: string;
    selected_options_ids?: string[];
  }>;
}

// ─── Component props ──────────────────────────────────────────────────────────

interface BaseProps {
  questionnaire: Questionnaire;
  /** Whether the questionnaire feature is enabled on the property */
  hasQuestionnaire?: boolean;
}

interface DisplayModeProps extends BaseProps {
  mode: "display";
}

interface AnswerModeProps extends BaseProps {
  mode: "answer";
  /**
   * Called when the client submits their answers.
   * Receives the structured payload ready to POST to your API.
   */
  onSubmit: (payload: QuestionnaireSubmissionPayload) => void | Promise<void>;
  /** Optional: pre-fill answers (e.g. for edit flows) */
  initialAnswers?: AnswersMap;
  /** Show a loading state on the submit button */
  isSubmitting?: boolean;
}

export type PropertyQuestionnaireProps = DisplayModeProps | AnswerModeProps;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getQuestionTypeMeta(type: QuestionType) {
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

// Builds initial answers.
function buildInitialAnswers(questions: Question[]): AnswersMap {
  return Object.fromEntries(
    questions.map((q) => [
      q.id,
      q.type === "MULTIPLE_CHOICE"
        ? { selected_options_ids: [] }
        : q.type === "SINGLE_CHOICE"
        ? { selected_option_id: undefined }
        : { text_value: "" },
    ])
  );
}

// Validates answers.
function validateAnswers(questions: Question[], answers: AnswersMap): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const q of questions) {
    if (!q.is_required) continue;
    const ans = answers[q.id];
    if (!ans) { errors[q.id] = "This question is required."; continue; }
    if ((q.type === "TEXT" || q.type === "TEXTAREA") && !ans.text_value?.trim()) {
      errors[q.id] = "Please provide an answer.";
    }
    if (q.type === "SINGLE_CHOICE" && !ans.selected_option_id) {
      errors[q.id] = "Please select an option.";
    }
    if (q.type === "MULTIPLE_CHOICE" && (!ans.selected_options_ids || ans.selected_options_ids.length === 0)) {
      errors[q.id] = "Please select at least one option.";
    }
  }
  return errors;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      {eyebrow && (
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">{eyebrow}</div>
      )}
      <h3 className="text-lg font-semibold tracking-tight text-gray-900">{title}</h3>
      {description && <p className="text-sm leading-relaxed text-gray-500">{description}</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DISPLAY MODE — single question card
// ─────────────────────────────────────────────────────────────────────────────

function DisplayQuestion({ question, index }: { question: Question; index: number }) {
  const meta = getQuestionTypeMeta(question.type);
  const isChoice = question.type === "SINGLE_CHOICE" || question.type === "MULTIPLE_CHOICE";
  const isText = question.type === "TEXT" || question.type === "TEXTAREA";

  return (
    <li className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
      {/* Question row */}
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-500">
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}>
              {meta.icon}&nbsp;{meta.label}
            </span>
            {question.is_required ? (
              <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-600">
                Required
              </span>
            ) : (
              <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-400">
                Optional
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold leading-snug text-gray-900">{question.text}</p>
        </div>
      </div>

      {/* Choice options */}
      {isChoice && question.options.length > 0 && (
        <div className="border-t border-gray-200 px-5 py-4">
          <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
            Answer options
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((opt, optIdx) => (
              <div
                key={opt.id}
                className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5"
              >
                <div
                  className={`h-4 w-4 shrink-0 border-2 border-gray-300 bg-white ${
                    question.type === "MULTIPLE_CHOICE" ? "rounded" : "rounded-full"
                  }`}
                />
                <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{opt.text}</span>
                <span className="shrink-0 text-xs text-gray-300">#{optIdx + 1}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Text answer placeholder */}
      {isText && (
        <div className="border-t border-gray-200 px-5 py-4">
          <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">
            Answer field
          </div>
          <div
            className={`rounded-xl border border-dashed border-gray-300 bg-white px-4 py-3 text-sm italic text-gray-400 ${
              question.type === "TEXTAREA" ? "min-h-[72px]" : ""
            }`}
          >
            {question.type === "TEXTAREA"
              ? "Client types a long text answer here…"
              : "Client types a short text answer here…"}
          </div>
        </div>
      )}
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ANSWER MODE — single interactive question card
// ─────────────────────────────────────────────────────────────────────────────

function AnswerQuestion({
  question,
  index,
  answer,
  error,
  onChange,
}: {
  question: Question;
  index: number;
  answer: AnswerState;
  error?: string;
  onChange: (questionId: string, next: AnswerState) => void;
}) {
  const meta = getQuestionTypeMeta(question.type);

  // Handles text change.
  const handleTextChange = (val: string) => onChange(question.id, { text_value: val });

  // Handles single choice.
  const handleSingleChoice = (optId: string) => onChange(question.id, { selected_option_id: optId });

  // Handles multiple choice.
  const handleMultipleChoice = (optId: string, checked: boolean) => {
    const current = answer.selected_options_ids ?? [];
    const next = checked ? [...current, optId] : current.filter((id) => id !== optId);
    onChange(question.id, { selected_options_ids: next });
  };

  return (
    <li
      className={`overflow-hidden rounded-2xl border transition ${
        error ? "border-red-300 bg-red-50/30" : "border-gray-200 bg-white"
      }`}
    >
      {/* Header */}
      <div className="flex items-start gap-4 px-5 py-4">
        <div
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
            error
              ? "border-red-300 bg-red-50 text-red-600"
              : "border-gray-200 bg-gray-50 text-gray-500"
          }`}
        >
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}>
              {meta.icon}&nbsp;{meta.label}
            </span>
            {question.is_required ? (
              <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-600">
                Required
              </span>
            ) : (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-[11px] font-medium text-gray-400">
                Optional
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold leading-snug text-gray-900">{question.text}</p>
        </div>
      </div>

      {/* Answer input area */}
      <div className="border-t border-gray-200 px-5 py-4">
        {/* TEXT */}
        {question.type === "TEXT" && (
          <input
            type="text"
            value={answer.text_value ?? ""}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Type your answer here…"
            className={`w-full rounded-xl border px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:ring-2 ${
              error
                ? "border-red-300 bg-red-50 focus:border-red-400 focus:ring-red-200"
                : "border-gray-300 bg-white focus:border-gray-400 focus:ring-gray-200"
            }`}
          />
        )}

        {/* TEXTAREA */}
        {question.type === "TEXTAREA" && (
          <textarea
            value={answer.text_value ?? ""}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Type your answer here…"
            rows={4}
            className={`w-full resize-none rounded-xl border px-4 py-3 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:ring-2 ${
              error
                ? "border-red-300 bg-red-50 focus:border-red-400 focus:ring-red-200"
                : "border-gray-300 bg-white focus:border-gray-400 focus:ring-gray-200"
            }`}
          />
        )}

        {/* SINGLE_CHOICE */}
        {question.type === "SINGLE_CHOICE" && question.options.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((opt) => {
              const isSelected = answer.selected_option_id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSingleChoice(opt.id)}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isSelected
                      ? "border-sky-400 bg-sky-50 ring-1 ring-sky-200"
                      : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${
                      isSelected ? "border-sky-500 bg-sky-500" : "border-gray-300 bg-white"
                    }`}
                  >
                    {isSelected && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </div>
                  <span className="min-w-0 flex-1 text-sm text-gray-700">{opt.text}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* MULTIPLE_CHOICE */}
        {question.type === "MULTIPLE_CHOICE" && question.options.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((opt) => {
              // Handles is checked.
              const isChecked = (answer.selected_options_ids ?? []).includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleMultipleChoice(opt.id, !isChecked)}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isChecked
                      ? "border-violet-400 bg-violet-50 ring-1 ring-violet-200"
                      : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition ${
                      isChecked ? "border-violet-500 bg-violet-500" : "border-gray-300 bg-white"
                    }`}
                  >
                    {isChecked && (
                      <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 10 10" fill="none">
                        <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  <span className="min-w-0 flex-1 text-sm text-gray-700">{opt.text}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Inline error */}
        {error && (
          <p className="mt-2 text-xs font-medium text-red-600">{error}</p>
        )}
      </div>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function PropertyQuestionnaire(props: PropertyQuestionnaireProps) {
  const { questionnaire, hasQuestionnaire } = props;

  // ── Answer mode state (only used in answer mode, but hooks must be top-level) ──
  const [answers, setAnswers] = useState<AnswersMap>(() => {
    if (props.mode === "answer" && props.initialAnswers) return props.initialAnswers;
    return buildInitialAnswers(questionnaire?.questions ?? []);
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = useCallback((questionId: string, next: AnswerState) => {
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    // Clear error on change
    setErrors((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (props.mode !== "answer") return;
    const questions = questionnaire?.questions ?? [];
    const validationErrors = validateAnswers(questions, answers);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    const payload: QuestionnaireSubmissionPayload = {
      questionnaire_id: questionnaire.id,
      answers: questions.map((q) => {
        const ans = answers[q.id] ?? {};
        return {
          question_id: q.id,
          text_value: ans.text_value,
          selected_option_id: ans.selected_option_id,
          selected_options_ids: ans.selected_options_ids,
        };
      }),
    };
    await props.onSubmit(payload);
    setSubmitted(true);
  }, [answers, props, questionnaire]);

  // ── Guard: questionnaire not enabled ──
  if (!hasQuestionnaire) return null;

  const questionCount = questionnaire?.questions?.length ?? 0;
  const sortedQuestions = [...(questionnaire?.questions ?? [])].sort(
    (a, b) => a.order_index - b.order_index
  );

  // ── Submitted success state (answer mode only) ──
  if (props.mode === "answer" && submitted) {
    return (
      <div className="rounded-[28px] border border-emerald-200 bg-emerald-50 px-6 py-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-300 bg-white text-2xl">
          ✓
        </div>
        <div className="text-base font-semibold text-emerald-800">Answers submitted</div>
        <p className="mt-1 text-sm text-emerald-700">
          Your responses have been recorded. Thank you!
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <SectionTitle
          eyebrow={props.mode === "display" ? "Questionnaire" : "Before your visit"}
          title={props.mode === "display" ? "Client questionnaire" : "Answer a few questions"}
          description={
            props.mode === "display"
              ? "Questions presented to clients when they book a visit for this property."
              : "A short questionnaire has been set up  to better understand your needs."
          }
        />
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Active
          </span>
          {questionnaire && (
            <span className="text-xs text-gray-400">
              {questionCount} / {questionnaire.max_questions} question{questionCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {/* ── Empty state ── */}
      {!questionnaire || questionCount === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 py-10 text-center">
          <div className="text-sm font-medium text-gray-500">
            Questionnaire is enabled but no questions have been configured yet.
          </div>
        </div>
      ) : (
        <>
          {/* ── Questions list ── */}
          <ol className="mt-6 space-y-3">
            {sortedQuestions.map((q, idx) =>
              props.mode === "display" ? (
                <DisplayQuestion key={q.id} question={q} index={idx} />
              ) : (
                <AnswerQuestion
                  key={q.id}
                  question={q}
                  index={idx}
                  answer={answers[q.id] ?? {}}
                  error={errors[q.id]}
                  onChange={handleChange}
                />
              )
            )}
          </ol>

          {/* ── Display mode footer ── */}
          {props.mode === "display" && questionnaire.max_questions > questionCount && (
            <p className="mt-4 text-xs text-gray-400">
              {questionnaire.max_questions - questionCount} more question
              {questionnaire.max_questions - questionCount !== 1 ? "s" : ""} can still be added
              (limit: {questionnaire.max_questions})
            </p>
          )}

          {/* ── Answer mode submit button ── */}
          {props.mode === "answer" && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-xs text-gray-400">
                {sortedQuestions.filter((q) => q.is_required).length} required question
                {sortedQuestions.filter((q) => q.is_required).length !== 1 ? "s" : ""}
              </p>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={props.isSubmitting}
                className="inline-flex h-11 items-center gap-2 rounded-2xl border border-gray-900 bg-gray-900 px-6 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {props.isSubmitting ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Submitting…
                  </>
                ) : (
                  "Submit answers"
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}