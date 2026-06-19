"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import AuthFrame from "@/features/auth/components/AuthFrame";
import PasswordValidationChecklist from "@/features/auth/components/PasswordValidationChecklist";
import RecaptchaV2Checkbox from "@/components/RecaptchaV2Checkbox";
import VisibilityToggleButton from "@/features/auth/components/VisibilityToggleButton";
import { apiFetchClient } from "@/lib/api/client";
import ApiErrorAlert from "@/components/common/ApiErrorAlert";
import { toDisplayError, type DisplayError } from "@/lib/api/error-display";

// Renders the reset password form component.
export default function ResetPasswordForm() {
  const params = useSearchParams();
  const tokenFromUrl = params.get("token") || "";
  const emailFromUrl = params.get("email") || "";
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const captchaEnabled = Boolean(siteKey);

  const [token, setToken] = useState(tokenFromUrl);
  const [email, setEmail] = useState(emailFromUrl);
  const [verificationCode, setVerificationCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const inputClassName =
    "h-12 w-full rounded-2xl border border-border/70 bg-surface-2/30 px-4 text-sm text-foreground outline-none transition placeholder:text-muted/80 focus:border-brand/60 focus:ring-4 focus:ring-brand/15";

  const hasToken = Boolean(token.trim());
  const hasEmailCode = Boolean(email.trim() && verificationCode.trim());

  const canSubmit = useMemo(() => {
    if (!hasToken && !hasEmailCode) return false;
    if (password.length < 8) return false;
    if (password !== passwordConfirm) return false;
    if (captchaEnabled && !recaptchaToken) return false;
    return !loading;
  }, [hasToken, hasEmailCode, password, passwordConfirm, captchaEnabled, recaptchaToken, loading]);

  // Handles on submit.
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    const payload: Record<string, unknown> = {
      new_password: password,
      recaptchaToken: recaptchaToken ?? undefined,
    };

    if (token.trim()) {
      payload.token = token.trim();
    } else {
      payload.email = email.trim();
      payload.verification_code = verificationCode.trim();
    }

    try {
      const json = await apiFetchClient<{ message?: string }>("/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setMessage(json?.message || "Password updated.");
      setPassword("");
      setPasswordConfirm("");
      setVerificationCode("");
    } catch (err) {
      setError(toDisplayError(err, "Unable to reset password."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Recovery"
      title="Reset your password"
      subtitle="Use either your reset token or your email verification code to set a new password."
      panelTitle="Account recovery, simplified."
      panelDescription="Choose token-based or code-based reset depending on how you started the recovery flow."
      highlights={[
        "Email code reset flow for quick recovery.",
        "Token fallback for existing reset links.",
        "Fast redirect path back to client login after success.",
      ]}
    >
      <form className="mt-8 grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Reset token (optional)</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-solid fa-key" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11 pr-20`}
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
            />
            <VisibilityToggleButton
              visible={showToken}
              onToggle={() => setShowToken((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </label>

        <div className="rounded-2xl border border-border/60 bg-surface-2/20 px-3 py-2 text-xs text-muted">
          If you do not have a token, use your email + verification code below.
        </div>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">Email</span>
          <input
            className={inputClassName}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            type="email"
            placeholder="email@example.com"
          />
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">Verification code</span>
          <input
            className={inputClassName}
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Enter the 6-digit code"
          />
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">New password</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-solid fa-lock" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11 pr-20`}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
            <VisibilityToggleButton
              visible={showPassword}
              onToggle={() => setShowPassword((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">Confirm password</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-solid fa-check-double" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11 pr-20`}
              type={showPasswordConfirm ? "text" : "password"}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
            <VisibilityToggleButton
              visible={showPasswordConfirm}
              onToggle={() => setShowPasswordConfirm((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </label>

        <PasswordValidationChecklist password={password} confirmPassword={passwordConfirm} />

        {captchaEnabled ? (
          <div className="rounded-2xl border border-border/70 bg-surface-2/35 p-3">
            <RecaptchaV2Checkbox siteKey={siteKey} onChange={setRecaptchaToken} />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-surface-2/35 px-3 py-2 text-xs text-muted">
            reCAPTCHA is not configured. Set <code>NEXT_PUBLIC_RECAPTCHA_SITE_KEY</code> on frontend and
            <code> RECAPTCHA_SECRET_KEY</code> on backend to enable the “I&apos;m not a robot” check.
          </div>
        )}

        {error ? (
          <ApiErrorAlert error={error} />
        ) : null}

        {message ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-brand to-brand-2 px-4 text-sm font-semibold text-white shadow-[0_14px_24px_rgba(43,42,40,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_28px_rgba(43,42,40,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Updating..." : "Update password"}
        </button>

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
