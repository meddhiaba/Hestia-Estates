"use client";

import Link from "next/link";
import { useState } from "react";

import { AuthFrame } from "@/features/auth";
import RecaptchaV2Checkbox from "@/components/RecaptchaV2Checkbox";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError, type DisplayError } from "@/lib/api/error-display";
import ApiErrorAlert from "@/components/common/ApiErrorAlert";

// Renders the forgot password page component.
export default function ForgotPasswordPage() {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const captchaEnabled = Boolean(siteKey);

  const [email, setEmail] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const inputClassName =
    "h-12 w-full rounded-2xl border border-border/70 bg-surface-2/30 px-4 text-sm text-foreground outline-none transition placeholder:text-muted/80 focus:border-brand/60 focus:ring-4 focus:ring-brand/15";

  // Handles on submit.
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || loading) return;
    if (captchaEnabled && !recaptchaToken) return;

    setLoading(true);
    setError(null);
    setMessage(null);
    setResetUrl(null);
    setDebugCode(null);

    try {
      const json = await apiFetchClient<
        {
          success?: boolean;
          message?: string;
          data?: { reset_url?: string; accountExists?: boolean; verification_code_debug?: string };
        }
      >("/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          recaptchaToken: recaptchaToken ?? undefined,
        }),
      });

      setMessage(json?.message || "Reset link sent successfully. Please check your email.");
      setResetUrl(json?.data?.reset_url || null);
      setDebugCode(json?.data?.verification_code_debug || null);
    } catch (err) {
      setError(toDisplayError(err, "Unable to process request."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Password Help"
      title="Forgot your password?"
      subtitle="Request a secure reset link and recover your account without losing your booking context."
      panelTitle="Recover access quickly."
      panelDescription="The reset flow keeps client accounts safe while letting genuine users get back in with minimal friction."
      highlights={[
        "Email-based reset code requests with backend rate-aware handling.",
        "reCAPTCHA checkbox check to reduce abuse attempts.",
        "Use email + code on the reset screen to set a new password.",
      ]}
    >
      <form className="mt-8 grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Email</span>
          <input
            className={inputClassName}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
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

        {message ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
            <div className="mt-2 text-xs">
              Continue to{" "}
              <Link className="font-medium underline" href={`/auth/reset-password?email=${encodeURIComponent(email.trim())}`}>
                reset password
              </Link>
              {" "}and enter the code from your email.
            </div>
            {resetUrl ? (
              <div className="mt-2 break-all text-xs">
                Development link:{" "}
                <a className="font-medium underline" href={resetUrl}>
                  {resetUrl}
                </a>
              </div>
            ) : null}
            {debugCode ? (
              <div className="mt-2 text-xs">
                Development code: <code>{debugCode}</code>
              </div>
            ) : null}
          </div>
        ) : null}

        {message ? (
          <Link
            href={`/auth/reset-password?email=${encodeURIComponent(email.trim())}`}
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-brand to-brand-2 px-4 text-sm font-semibold text-white shadow-[0_14px_24px_rgba(43,42,40,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_28px_rgba(43,42,40,0.24)]"
          >
            Continue to enter code
          </Link>
        ) : (
          <button
            type="submit"
            disabled={loading || !email.trim() || (captchaEnabled && !recaptchaToken)}
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-brand to-brand-2 px-4 text-sm font-semibold text-white shadow-[0_14px_24px_rgba(43,42,40,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_28px_rgba(43,42,40,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send reset code"}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>Back to</span>
          <Link href="/auth/login" className="font-medium text-brand hover:underline">
            Login
          </Link>
        </div>
      </form>
    </AuthFrame>
  );
}
