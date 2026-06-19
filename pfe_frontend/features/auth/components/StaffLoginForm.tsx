"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import AuthFrame from "@/features/auth/components/AuthFrame";
import RecaptchaV2Checkbox from "@/components/RecaptchaV2Checkbox";
import VisibilityToggleButton from "@/features/auth/components/VisibilityToggleButton";
import { apiFetchClient } from "@/lib/api/client";
import ApiErrorAlert from "@/components/common/ApiErrorAlert";
import { toDisplayError, type DisplayError } from "@/lib/api/error-display";

type StaffLoginResponse = {
  success?: boolean;
  message?: string;
  data?: {
    token_type?: string;
    expires_in?: string;
    role?: "ADMIN" | "AGENT";
  };
};

// Renders the staff login form component.
export default function StaffLoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/dashboard";

  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const captchaEnabled = Boolean(siteKey);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<DisplayError | null>(null);
  const [loading, setLoading] = useState(false);
  const inputClassName =
    "h-12 w-full rounded-2xl border border-border/70 bg-surface-2/30 px-4 text-sm text-foreground outline-none transition placeholder:text-muted/80 focus:border-brand/60 focus:ring-4 focus:ring-brand/15";

  const canSubmit = useMemo(() => {
    if (!email.trim() || !password) return false;
    if (captchaEnabled && !recaptchaToken) return false;
    return !loading;
  }, [email, password, captchaEnabled, recaptchaToken, loading]);

  // Handles on submit.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetchClient<StaffLoginResponse>("/staff/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(captchaEnabled ? { recaptchaToken } : {}),
        }),
      });

      router.push(next);
      router.refresh();
    } catch (err) {
      setError(toDisplayError(err, "Login failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Staff Access"
      title="Team sign in"
      subtitle="Authenticate with your staff account to manage listings, appointments, and conversations."
      panelTitle="Operational control in one place."
      panelDescription="Agents and admins share a focused workspace with secure role-based access and fast booking follow-up."
      highlights={[
        "Separate staff authentication endpoint with role-aware sessions.",
        "Appointment updates connected to Telegram and workflow actions.",
        "reCAPTCHA checkbox protection for sensitive backoffice access.",
      ]}
    >
      <form className="mt-8 grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Email</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-regular fa-envelope" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              placeholder="staff@example.com"
              required
            />
          </div>
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">Password</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-solid fa-shield-halved" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11 pr-20`}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <VisibilityToggleButton
              visible={showPassword}
              onToggle={() => setShowPassword((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </label>

        {captchaEnabled ? (
          <div className="rounded-2xl border border-border/70 bg-surface-2/35 p-3">
            <RecaptchaV2Checkbox siteKey={siteKey} onChange={setRecaptchaToken} />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-surface-2/35 px-3 py-2 text-xs text-muted">
            reCAPTCHA is not configured. Set <code>NEXT_PUBLIC_RECAPTCHA_SITE_KEY</code> on frontend and
            <code> RECAPTCHA_SECRET_KEY</code> on backend to enable “I&apos;m not a robot”.
          </div>
        )}

        {error ? (
          <ApiErrorAlert error={error} />
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-brand to-brand-2 px-4 text-sm font-semibold text-white shadow-[0_14px_24px_rgba(43,42,40,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_28px_rgba(43,42,40,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>Forgot password?</span>
          <Link href="/auth/forgot-password" className="font-medium text-brand hover:underline">
            Reset it
          </Link>
          <span className="px-2 text-border">|</span>
          <Link href="/auth/reset-password" className="font-medium text-brand hover:underline">
            I have a code
          </Link>
        </div>
      </form>
    </AuthFrame>
  );
}
