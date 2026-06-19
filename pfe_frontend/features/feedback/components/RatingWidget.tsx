"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toDisplayError } from "@/lib/api/error-display";

type TargetType = "agents" | "properties";

type Summary = { average: number; count: number };
type Review = { id: string; score: number; comment?: string | null } | null;

// Returns api base url.
function getApiBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL || "/api";
  return base.replace(/\/+$/, "");
}

// Handles clamp score.
function clampScore(value: number) {
  if (value < 1) return 1;
  if (value > 5) return 5;
  return value;
}

// Renders the stars component.
function Stars({ value }: { value: number }) {
  const rounded = Math.round(value * 10) / 10;
  const full = Math.round(rounded);
  return (
    <div className="flex items-center gap-1" aria-label={`Average rating ${rounded} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => {
        const on = i + 1 <= full;
        return (
          <i
            key={i}
            className={`${on ? "fa-solid" : "fa-regular"} fa-star text-[13px] ${on ? "text-accent" : "text-muted"}`}
            aria-hidden="true"
          />
        );
      })}
      <span className="ml-1 text-xs text-muted">{rounded.toFixed(1)}</span>
    </div>
  );
}

// Renders the star input component.
function StarInput({
  name,
  value,
  onChange,
  label,
}: {
  name: string;
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }, (_, i) => {
          const score = i + 1;
          const checked = value === score;
          return (
            <label
              key={score}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 focus-within:ring-2 focus-within:ring-brand/30"
              title={`${score} / 5`}
            >
              <input
                className="sr-only"
                type="radio"
                name={name}
                value={score}
                checked={checked}
                onChange={() => onChange(score)}
              />
              <i
                className={`${score <= value ? "fa-solid text-accent" : "fa-regular text-muted"} fa-star text-base`}
                aria-hidden="true"
              />
              <span className="sr-only">{score} star</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// Renders the rating widget component.
export default function RatingWidget({
  targetType,
  targetId,
  title,
  appointmentId,
  className,
}: {
  targetType: TargetType;
  targetId: string;
  title: string;
  appointmentId?: string | null;
  className?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [myReview, setMyReview] = useState<Review>(null);
  const [score, setScore] = useState<number>(5);
  const [comment, setComment] = useState<string>("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const apiBase = useMemo(() => getApiBaseUrl(), []);
  const currentQuery = searchParams?.toString() || "";
  const nextPath = `${pathname || "/"}${currentQuery ? `?${currentQuery}` : ""}`;
  const loginHref = `/auth/login?next=${encodeURIComponent(nextPath)}`;

  // Handles refresh summary.
  async function refreshSummary() {
    const res = await fetch(`${apiBase}/reviews/${targetType}/${targetId}/summary`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    // Handles json.
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Summary } | null;
    if (res.ok && json?.data) setSummary(json.data);
  }

  // Handles refresh mine.
  async function refreshMine() {
    const res = await fetch(`${apiBase}/reviews/${targetType}/${targetId}/mine`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      credentials: "include",
    });

    if (res.status === 401) {
      setNeedsLogin(true);
      return;
    }

    // Handles json.
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Review } | null;
    if (res.ok) {
      setNeedsLogin(false);
      // Handles review.
      const review = (json?.data ?? null) as Review;
      setMyReview(review);
      if (review?.score) setScore(clampScore(review.score));
      setComment(review?.comment ?? "");
    }
  }

  useEffect(() => {
    refreshSummary().catch(() => null);
    refreshMine().catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetType, targetId]);

  useEffect(() => {
    if (!saved) return;
    const timeoutId = window.setTimeout(() => setSaved(false), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [saved]);

  // Handles on submit.
  async function onSubmit() {
    if (loading) return;
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch(`${apiBase}/reviews/${targetType}/${targetId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({
          score,
          comment: comment.trim() ? comment.trim() : null,
          ...(appointmentId ? { appointmentId } : {}),
        }),
      });

      if (res.status === 401) {
        setNeedsLogin(true);
        throw new Error("Please login to submit a rating.");
      }

      // Handles json.
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; message?: string; data?: Review }
        | null;
      if (!res.ok) {
        throw new Error(json?.message || "Unable to save rating.");
      }

      setSaved(true);
      setComment("");
      setMyReview((json?.data ?? null) as Review);
      await refreshSummary();
    } catch (e) {
      const display = toDisplayError(e, "We could not save your rating right now. Please try again.", {
        context: "RatingWidget.onSubmit",
      });
      setError(display.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={className || "rounded-2xl border border-border bg-surface p-6"}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            {summary ? <Stars value={summary.average} /> : <span>Loading rating...</span>}
            {summary ? <span>({summary.count})</span> : null}
          </div>
        </div>
      </div>

      {needsLogin ? (
        <div className="mt-4 text-sm text-muted">
          <Link href={loginHref} className="font-medium text-brand hover:underline">
            Login
          </Link>{" "}
          to leave a rating.
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <StarInput name={`rating-${targetType}-${targetId}`} value={score} onChange={setScore} label="Your rating" />
          <label className="grid gap-2 text-sm">
            <span className="font-medium">Comment</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-brand/30"
              placeholder="Share your experience..."
            />
          </label>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </div>
          ) : null}

          {saved ? (
            <div className="rounded-xl border border-brand/20 bg-brand/10 px-3 py-2 text-sm text-brand" role="status">
              Rating saved.
            </div>
          ) : null}

          <button
            type="button"
            onClick={onSubmit}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {loading ? "Saving..." : myReview ? "Update rating" : "Submit rating"}
          </button>
        </div>
      )}
    </section>
  );
}
