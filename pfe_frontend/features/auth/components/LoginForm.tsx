"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import AuthFrame from "@/features/auth/components/AuthFrame";
import RecaptchaV2Checkbox from "@/components/RecaptchaV2Checkbox";
import VisibilityToggleButton from "@/features/auth/components/VisibilityToggleButton";
import { apiFetchClient } from "@/lib/api/client";
import ApiErrorAlert from "@/components/common/ApiErrorAlert";
import { toDisplayError, type DisplayError } from "@/lib/api/error-display";
import { resendVerificationCode, type ResendCodeResponse } from "@/features/auth/resend-code";
import { useVerificationResend } from "@/features/auth/components/useVerificationResend";
import { writeClientAuthStateCache } from "@/lib/clientAuthState";

type GoogleCredentialResponse = {
  credential?: string;
};

type GoogleAccountsId = {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

// Handles looks like email.
function looksLikeEmail(value: string) {
  return value.includes("@");
}

// Builds a debug-aware verification message for local development.
function buildVerificationMessage(baseMessage: string, debugCode?: string) {
  const code = String(debugCode || "").trim();
  if (!code) return baseMessage;
  return `${baseMessage} Dev code: ${code}`;
}

type ClientLoginResponse = {
  success?: boolean;
  message?: string;
  data?: {
    token_type?: string;
    expires_in?: string;
    verification_required?: boolean;
    email?: string;
    resend_after_seconds?: number;
    verification_code_debug?: string;
  };
};

type GoogleLoginResponse = ResendCodeResponse;

// Renders the login form component.
export default function LoginForm() {
  const search = useSearchParams();
  const next = search.get("next") || "/";

  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const captchaEnabled = Boolean(siteKey);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);

  const [googleReady, setGoogleReady] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState<string | null>(null);
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);
  const [googlePhone, setGooglePhone] = useState("");
  const [googleVerificationCode, setGoogleVerificationCode] = useState("");
  const [googleNeedsPhone, setGoogleNeedsPhone] = useState(false);
  const [googleAwaitingVerification, setGoogleAwaitingVerification] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [error, setError] = useState<DisplayError | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const loginResend = useVerificationResend();
  const googleResend = useVerificationResend();
  const inputClassName =
    "h-12 w-full rounded-2xl border border-border/70 bg-surface-2/30 px-4 text-sm text-foreground outline-none transition placeholder:text-muted/80 focus:border-brand/60 focus:ring-4 focus:ring-brand/15";

  useEffect(() => {
    if (!googleClientId) return;
    let cancelled = false;
    let loadTimeout: ReturnType<typeof setTimeout> | null = null;

    // Handles init google.
    const initGoogle = () => {
      if (cancelled) return;
      const googleId = window.google?.accounts?.id;
      const container = googleButtonRef.current;
      if (!googleId || !container) {
        setGoogleLoadError("Google Sign-In could not initialize in this browser.");
        return;
      }

      googleId.initialize({
        client_id: googleClientId,
        callback: (response) => {
          const token = String(response?.credential || "").trim();
          if (!token) {
            setError(toDisplayError(new Error("Google sign-in did not return a token."), "Google sign-in failed."));
            return;
          }

          setGoogleIdToken(token);
          setGooglePhone("");
          setGoogleVerificationCode("");
          setGoogleNeedsPhone(false);
          setGoogleAwaitingVerification(false);
          void submitGoogleAuth(token, { includePhone: false, includeVerification: false });
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      container.innerHTML = "";
      googleId.renderButton(container, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 340,
      });
      if (loadTimeout) clearTimeout(loadTimeout);
      setGoogleLoadError(null);
      setGoogleReady(true);
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return () => {
        cancelled = true;
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => initGoogle();
    script.onerror = () => {
      if (cancelled) return;
      setGoogleLoadError("Google Sign-In is currently unavailable in this browser.");
    };
    document.head.appendChild(script);

    loadTimeout = setTimeout(() => {
      if (cancelled || googleReady) return;
      setGoogleLoadError("Google Sign-In took too long to load. Try refreshing or disabling blocking extensions.");
    }, 8000);

    return () => {
      cancelled = true;
      if (loadTimeout) clearTimeout(loadTimeout);
      script.onload = null;
      script.onerror = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleClientId]);

  const canSubmit = useMemo(() => {
    if (!identifier.trim() || !password) return false;
    if (awaitingVerification && !verificationCode.trim()) return false;
    if (captchaEnabled && !recaptchaToken) return false;
    return !loading;
  }, [identifier, password, awaitingVerification, verificationCode, captchaEnabled, recaptchaToken, loading]);

  const canResend = useMemo(() => {
    if (!awaitingVerification) return false;
    if (loginResend.isCoolingDown) return false;
    if (captchaEnabled && !recaptchaToken) return false;
    return !loading && !loginResend.loading;
  }, [awaitingVerification, loginResend.isCoolingDown, captchaEnabled, recaptchaToken, loading, loginResend.loading]);

  const canContinueGoogle = useMemo(() => {
    if (!googleIdToken) return false;
    if (googleNeedsPhone && !googlePhone.trim()) return false;
    if (googleAwaitingVerification && !googleVerificationCode.trim()) return false;
    return !googleLoading;
  }, [googleAwaitingVerification, googleIdToken, googleLoading, googleNeedsPhone, googlePhone, googleVerificationCode]);

  const canResendGoogle = useMemo(() => {
    if (!googleAwaitingVerification || !googleIdToken) return false;
    if (googleResend.isCoolingDown) return false;
    return !googleLoading && !googleResend.loading;
  }, [
    googleAwaitingVerification,
    googleIdToken,
    googleResend.isCoolingDown,
    googleLoading,
    googleResend.loading,
  ]);

  // Submits google auth.
  async function submitGoogleAuth(
    explicitToken?: string,
    options?: { includePhone?: boolean; includeVerification?: boolean }
  ) {
    const token = String(explicitToken || googleIdToken || "").trim();
    if (!token) return;

    const includePhone = options?.includePhone ?? true;
    const includeVerification = options?.includeVerification ?? googleAwaitingVerification;

    setGoogleLoading(true);
    setError(null);
    setMessage(null);

    const body: Record<string, unknown> = {
      id_token: token,
      ...(includePhone && googlePhone.trim() ? { phone: googlePhone.trim() } : {}),
      ...(includeVerification ? { verification_code: googleVerificationCode.trim() } : {}),
    };

    try {
      const response = await apiFetchClient<GoogleLoginResponse>("/auth/google", {
        method: "POST",
        body: JSON.stringify(body),
      });

      setGoogleIdToken(token);

      if (response?.data?.phone_required) {
        setGoogleNeedsPhone(true);
        setGoogleAwaitingVerification(false);
        setMessage(response.message || "Please add your phone number to continue.");
        return;
      }

      if (response?.data?.verification_required) {
        setGoogleNeedsPhone(false);
        setGoogleAwaitingVerification(true);
        googleResend.setCooldownFromResponse(response?.data?.resend_after_seconds);
        setMessage(response.message || `Verification code sent to ${response?.data?.email || "your email"}.`);
        return;
      }

      writeClientAuthStateCache("client");
      window.location.assign(next);
      return;
    } catch (err) {
      setError(toDisplayError(err, "Google sign-in failed."));
    } finally {
      setGoogleLoading(false);
    }
  }

  // Handles on resend code.
  async function onResendCode() {
    if (!canResend) return;

    loginResend.setLoading(true);
    setError(null);
    setMessage(null);

    const id = identifier.trim();
    const body: Record<string, unknown> = {
      flow: "LOGIN",
      password,
      ...(captchaEnabled ? { recaptchaToken } : {}),
      ...(looksLikeEmail(id) ? { email: id } : { telegram_id: id }),
    };

    try {
      const response = await resendVerificationCode(body);

      if (response?.data?.verification_required) {
        setAwaitingVerification(true);
        loginResend.setCooldownFromResponse(response?.data?.resend_after_seconds);
        setMessage(
          buildVerificationMessage(
            response.message || `Verification code sent to ${response?.data?.email || id}.`,
            response?.data?.verification_code_debug
          )
        );
      }
    } catch (err) {
      loginResend.syncCooldownFromError(err);
      setError(toDisplayError(err, "Unable to resend verification code."));
    } finally {
      loginResend.setLoading(false);
    }
  }

  // Handles on resend google code.
  async function onResendGoogleCode() {
    if (!canResendGoogle) return;

    googleResend.setLoading(true);
    setError(null);
    setMessage(null);

    const body: Record<string, unknown> = {
      flow: "GOOGLE",
      id_token: String(googleIdToken || "").trim(),
      ...(googlePhone.trim() ? { phone: googlePhone.trim() } : {}),
    };

    try {
      const response = await resendVerificationCode(body);

      if (response?.data?.verification_required) {
        setGoogleAwaitingVerification(true);
        googleResend.setCooldownFromResponse(response?.data?.resend_after_seconds);
        setMessage(response.message || `Verification code sent to ${response?.data?.email || "your email"}.`);
      }
    } catch (err) {
      googleResend.syncCooldownFromError(err);
      setError(toDisplayError(err, "Unable to resend Google verification code."));
    } finally {
      googleResend.setLoading(false);
    }
  }

  // Handles on submit.
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    const id = identifier.trim();

    const body: Record<string, unknown> = {
      password,
      ...(awaitingVerification ? { verification_code: verificationCode.trim() } : {}),
      ...(captchaEnabled ? { recaptchaToken } : {}),
      ...(looksLikeEmail(id) ? { email: id } : { telegram_id: id }),
    };

    try {
      const response = await apiFetchClient<ClientLoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      });

      if (response?.data?.verification_required) {
        setAwaitingVerification(true);
        loginResend.setCooldownFromResponse(response?.data?.resend_after_seconds);
        setMessage(
          buildVerificationMessage(
            response?.message || `Verification code sent to ${response?.data?.email || id}.`,
            response?.data?.verification_code_debug
          )
        );
        return;
      }

      writeClientAuthStateCache("client");
      window.location.assign(next);
      return;
    } catch (err) {
      setError(toDisplayError(err, "Login failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Client Access"
      title="Welcome back"
      subtitle="Sign in with your email, Telegram ID, or Google account to continue your property journey."
      panelTitle="Appointments with less friction."
      panelDescription="Track favorites, keep your booking history, and jump directly into Telegram from each listing."
      highlights={[
        "Single account access across website and Telegram booking flow.",
        "Google sign-in can create your account with verified email and profile name.",
        "If phone is missing, we ask for it and verify with a code before final sign-in.",
      ]}
    >
      <form className="mt-8 grid gap-4" onSubmit={onSubmit}>
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Email or Telegram ID</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-regular fa-user" aria-hidden="true" />
            </span>
            <input
              className={`${inputClassName} pl-11`}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              placeholder="email@example.com or 1000000001"
              required
            />
          </div>
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium">Password</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
              <i className="fa-solid fa-lock" aria-hidden="true" />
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

        {awaitingVerification ? (
          <div className="grid gap-3">
            <label className="grid gap-2 text-sm">
              <span className="font-medium">Verification code</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">
                  <i className="fa-solid fa-key" aria-hidden="true" />
                </span>
                <input
                  className={`${inputClassName} pl-11`}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter the 6-digit code"
                  required
                />
              </div>
            </label>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <button
                type="button"
                onClick={() => void onResendCode()}
                disabled={!canResend}
                className="font-medium text-brand transition hover:underline disabled:cursor-not-allowed disabled:text-muted"
              >
                {loginResend.loading
                  ? "Sending..."
                  : loginResend.cooldownSeconds > 0
                    ? `Resend in ${loginResend.cooldownSeconds}s`
                    : "Resend code"}
              </button>
              {captchaEnabled && !recaptchaToken ? <span>Complete reCAPTCHA to resend.</span> : null}
            </div>
          </div>
        ) : null}

        {captchaEnabled ? (
          <div className="rounded-2xl border border-border/70 bg-surface-2/35 p-3">
            <RecaptchaV2Checkbox siteKey={siteKey} onChange={setRecaptchaToken} />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-surface-2/35 px-3 py-2 text-xs text-muted">
            reCAPTCHA is not configured. Set <code>NEXT_PUBLIC_RECAPTCHA_SITE_KEY</code> on frontend and
            <code> RECAPTCHA_SECRET_KEY</code> on backend to enable &ldquo;I&apos;m not a robot&rdquo;.
          </div>
        )}

        {error ? <ApiErrorAlert error={error} /> : null}

        {message ? (
          <div
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            role="status"
          >
            {message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-brand to-brand-2 px-4 text-sm font-semibold text-white shadow-[0_14px_24px_rgba(43,42,40,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_28px_rgba(43,42,40,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Signing in..." : awaitingVerification ? "Verify and sign in" : "Send verification code"}
        </button>

        <div className="flex items-center gap-3 py-1 text-xs uppercase tracking-[0.12em] text-muted">
          <span className="h-px flex-1 bg-border/70" />
          <span>or</span>
          <span className="h-px flex-1 bg-border/70" />
        </div>

        {googleClientId ? (
          <div className="grid gap-3 rounded-2xl border border-border/70 bg-surface-2/35 p-3">
            <p className="text-sm text-foreground">Continue with Google</p>
            <div ref={googleButtonRef} className="flex min-h-11 items-center justify-center" />
            {!googleReady && !googleLoadError ? (
              <div className="text-xs text-muted">Loading Google sign-in...</div>
            ) : null}
            {googleLoadError ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {googleLoadError}
              </div>
            ) : null}

            {googleNeedsPhone || googleAwaitingVerification ? (
              <>
                <label className="grid gap-2 text-sm">
                  <span className="font-medium">Phone</span>
                  <input
                    className={inputClassName}
                    value={googlePhone}
                    onChange={(e) => setGooglePhone(e.target.value)}
                    autoComplete="tel"
                    placeholder="+216..."
                    required
                  />
                </label>

                {googleAwaitingVerification ? (
                  <div className="grid gap-3">
                    <label className="grid gap-2 text-sm">
                      <span className="font-medium">Verification code</span>
                      <input
                        className={inputClassName}
                        value={googleVerificationCode}
                        onChange={(e) => setGoogleVerificationCode(e.target.value)}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="Enter the code sent to your email"
                        required
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void onResendGoogleCode()}
                      disabled={!canResendGoogle}
                      className="w-fit font-medium text-brand transition hover:underline disabled:cursor-not-allowed disabled:text-muted"
                    >
                      {googleResend.loading
                        ? "Sending..."
                        : googleResend.cooldownSeconds > 0
                          ? `Resend in ${googleResend.cooldownSeconds}s`
                          : "Resend code"}
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() =>
                    void submitGoogleAuth(undefined, {
                      includePhone: true,
                      includeVerification: googleAwaitingVerification,
                    })
                  }
                  disabled={!canContinueGoogle}
                  className="inline-flex h-11 items-center justify-center rounded-2xl border border-border/80 bg-surface px-4 text-sm font-semibold text-foreground transition hover:border-brand/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {googleLoading
                    ? "Processing Google sign-in..."
                    : googleAwaitingVerification
                      ? "Verify and sign in with Google"
                      : "Send verification code"}
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-surface-2/35 px-3 py-2 text-xs text-muted">
            Google sign-in is disabled. Set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> on frontend and
            <code> GOOGLE_CLIENT_ID</code> on backend.
          </div>
        )}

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

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>No account?</span>
          <Link href="/auth/register" className="font-medium text-brand hover:underline">
            Create one
          </Link>
        </div>
      </form>
    </AuthFrame>
  );
}
