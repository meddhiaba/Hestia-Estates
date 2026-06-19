"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Button from "@/components/ui/Button";
import RecaptchaV2Checkbox from "@/components/RecaptchaV2Checkbox";
import { apiFetchClient } from "@/lib/api/client";
import type { Property } from "@/lib/models";

const QuestionnaireDrawer = dynamic(
  () => import("@/features/properties/components/QuestionnaireDrawer"),
  { ssr: false },
);

type StartRdvResponse = {
  ok?: boolean;
  code?: string;
  conversationId?: string;
  startToken?: string;
  telegramLinked?: boolean;
  deepLink?: string | null;
  loginUrl?: string;
  data?: { deepLink?: string | null };
  message?: string;
};

type Props = {
  propertyId: string;
  property?: Pick<Property, "has_questionnaire" | "questionnaire" | "title" | "address">;
  label?: string;
  iconOnly?: boolean;
};

const CAPTCHA_MAX_AGE_MS = 90_000;

// Renders the schedule visit telegram button component.
export default function ScheduleVisitTelegramButton({
  propertyId,
  property,
  label,
  iconOnly = false,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginUrl, setLoginUrl] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaSolvedAt, setCaptchaSolvedAt] = useState<number | null>(null);
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0);
  const [questionnaireOpen, setQuestionnaireOpen] = useState(false);
  const [initialAlreadySubmitted, setInitialAlreadySubmitted] = useState(false);
  const [statusCheckError, setStatusCheckError] = useState<string | null>(null);
  const [checkingQuestionnaireStatus, setCheckingQuestionnaireStatus] = useState(false);

  const a11yLabel = label ?? "Book this visit on Telegram";
  const buttonText = checkingQuestionnaireStatus
    ? "Checking booking status..."
    : loading
      ? "Opening Telegram..."
      : a11yLabel;
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const captchaEnabled = Boolean(siteKey);
  const hasQuestionnaire =
    Boolean(property?.has_questionnaire) && Boolean(property?.questionnaire?.id);

  // Handles to friendly error.
  function toFriendlyError(message?: string) {
    const text = String(message || "").trim();
    if (!text) return "We could not start Telegram booking right now. Please try again.";
    if (/captcha|robot/i.test(text)) return "Captcha check failed. Tick the checkbox again, then retry.";
    if (/missing token/i.test(text)) return "Please sign in again, complete captcha, then retry booking.";
    if (/login/i.test(text)) return "Please log in before booking a visit.";
    return "We could not start Telegram booking right now. Please try again.";
  }

  function isCaptchaFresh() {
    if (!captchaEnabled) return true;
    if (!captchaToken || !captchaSolvedAt) return false;
    return Date.now() - captchaSolvedAt < CAPTCHA_MAX_AGE_MS;
  }

  function resetCaptchaWithMessage(message: string) {
    setCaptchaToken(null);
    setCaptchaSolvedAt(null);
    setCaptchaResetSignal((value) => value + 1);
    setLoginUrl(null);
    setError(message);
  }

  function handleCaptchaChange(token: string | null) {
    setCaptchaToken(token);
    setCaptchaSolvedAt(token ? Date.now() : null);

    if (token) {
      setError((current) =>
        current && /captcha|security check/i.test(current) ? null : current
      );
    }
  }

  // Returns friendly status check error.
  function getFriendlyStatusCheckError(error: unknown) {
    const message = error instanceof Error ? error.message : '';

    if (message.toLowerCase().includes('unauthorized') || message.includes('401')) {
      return 'Please log in before booking a visit.';
    }

    if (message.toLowerCase().includes('forbidden') || message.includes('403')) {
      return 'You do not have permission to book this visit with this account.';
    }

    if (message.toLowerCase().includes('network') || message.toLowerCase().includes('fetch')) {
      return 'We could not check your booking status. Please check your connection and try again.';
    }

    return 'We could not check your booking status right now. Please try again.';
  }

  // Handles check questionnaire booking status.
  async function checkQuestionnaireBookingStatus() {
    setStatusCheckError(null);
    setCheckingQuestionnaireStatus(true);

    try {
      const response = await apiFetchClient<{
        success: boolean;
        data: {
          hasUpcomingAppointment: boolean;
          hasQuestionnaireSubmission: boolean;
          shouldSkipQuestionnaire: boolean;
          appointment: null | {
            id: string;
            start_time: string;
            end_time?: string | null;
            status: string;
          };
          submission: null | {
            id: string;
            appointment_id?: string | null;
            created_at: string;
          };
        };
      }>(`/questionnaires/properties/${propertyId}/booking-status`);

      return Boolean(response?.data?.shouldSkipQuestionnaire);
    } catch (error) {
      console.error('Failed to check questionnaire booking status:', error);
      setStatusCheckError(getFriendlyStatusCheckError(error));

      // Fail open so users can still proceed to questionnaire when pre-check fails.
      return false;
    } finally {
      setCheckingQuestionnaireStatus(false);
    }
  }

  // Handles start flow.
  async function startFlow() {
    if (!isCaptchaFresh()) {
      resetCaptchaWithMessage("Security check expired. Tick the captcha again, then continue.");
      return;
    }

    setLoading(true);
    setError(null);
    setLoginUrl(null);

    try {
      const res = await fetch("/api/rdv/start", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ propertyId, recaptchaToken: captchaToken }),
      });

      // Handles data.
      const data = (await res.json()) as StartRdvResponse;

      if (!res.ok) {
        if (res.status === 401 || data?.code === "AUTH_REQUIRED") {
          const fallbackPath = pathname || `/properties/${propertyId}`;
          const fallbackLoginUrl = `/auth/login?next=${encodeURIComponent(fallbackPath)}`;
          setLoginUrl(data?.loginUrl || fallbackLoginUrl);
          throw new Error("Please login first to book via Telegram.");
        }

        if (data?.code === "CAPTCHA_EXPIRED" || data?.code === "CAPTCHA_RETRY_REQUIRED") {
          resetCaptchaWithMessage("Security check expired. Tick the captcha again, then retry.");
          return;
        }

        if (data?.code === "CAPTCHA_MISCONFIGURED") {
          throw new Error("Security check is misconfigured on the server. Update the live reCAPTCHA keys for this domain.");
        }

        throw new Error(data?.message || "Unable to start the Telegram scheduling flow.");
      }

      const deepLink = data.deepLink || data.data?.deepLink || null;
      if (deepLink) {
        window.location.href = deepLink;
        return;
      }

      if (data.startToken) {
        throw new Error(`Open Telegram and send: /start ${data.startToken}`);
      }

      throw new Error("Telegram booking did not return a valid link.");
    } catch (e) {
      setError(toFriendlyError(e instanceof Error ? e.message : undefined));
    } finally {
      setLoading(false);
    }
  }

  // Handles on click.
  async function onClick() {
    if (loading || checkingQuestionnaireStatus) return;

    if (hasQuestionnaire) {
      const shouldSkipQuestionnaire = await checkQuestionnaireBookingStatus();
      setInitialAlreadySubmitted(shouldSkipQuestionnaire);
    } else {
      setInitialAlreadySubmitted(false);
      setStatusCheckError(null);
    }

    setQuestionnaireOpen(true);
  }

  // Handles questionnaire submitted.
  function handleQuestionnaireSubmitted() {
    startFlow();
  }

  return (
    <div className="grid min-w-0 gap-2">
      <Button
        onClick={onClick}
        disabled={loading || checkingQuestionnaireStatus}
        aria-busy={loading || checkingQuestionnaireStatus}
        aria-label={buttonText}
        title={a11yLabel}
        variant="accent"
        size={iconOnly ? "icon" : "lg"}
        fullWidth={!iconOnly}
        className={iconOnly ? undefined : "text-center"}
      >
        <i className={loading ? "fa-solid fa-spinner fa-spin text-base" : "fa-brands fa-telegram text-base"} />
        {iconOnly ? <span className="sr-only">{a11yLabel}</span> : <span>{buttonText}</span>}
      </Button>

      {captchaEnabled && (
        <div className="grid w-full justify-items-center gap-1">
          <RecaptchaV2Checkbox
            siteKey={siteKey}
            onChange={handleCaptchaChange}
            resetSignal={captchaResetSignal}
          />
          <p className="text-center text-xs text-muted">
            Security check: complete it right before continuing to Telegram.
          </p>
        </div>
      )}

      {statusCheckError ? (
        <p className="mt-2 text-sm text-red-600">{statusCheckError}</p>
      ) : null}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <p>{error}</p>
          {loginUrl && (
            <p className="mt-1">
              <Link href={loginUrl} className="font-semibold underline hover:no-underline">
                Go to Login
              </Link>
            </p>
          )}
        </div>
      )}

      <QuestionnaireDrawer
        open={questionnaireOpen}
        onClose={() => setQuestionnaireOpen(false)}
        questionnaire={property?.questionnaire ?? { id: "", max_questions: 0, questions: [] }}
        propertyId={propertyId}
        initialAlreadySubmitted={initialAlreadySubmitted}
        propertyTitle={property?.title}
        propertyAddress={property?.address ?? undefined}
        onSubmitSuccess={handleQuestionnaireSubmitted}
        onBack={() => setQuestionnaireOpen(false)}
        onBrowse={() => router.push("/properties")}
      />
    </div>
  );
}
// "use client";

// import Link from "next/link";
// import { usePathname, useRouter } from "next/navigation";
// import { useState } from "react";
// import QuestionnaireDrawer from "@/features/properties/components/QuestionnaireDrawer";
// import type { Property } from "@/lib/models";

// type StartRdvResponse = {
//   ok?: boolean;
//   code?: string;
//   conversationId?: string;
//   startToken?: string;
//   telegramLinked?: boolean;
//   deepLink?: string | null;
//   loginUrl?: string;
//   data?: { deepLink?: string | null };
//   message?: string;
// };

// type Props = {
//   propertyId: string;
//   property?: Pick<Property, "has_questionnaire" | "questionnaire" | "title" | "address">;
//   label?: string;
//   iconOnly?: boolean;
// };

// export default function ScheduleVisitTelegramButton({
//   propertyId,
//   property,
//   label,
//   iconOnly = false,
// }: Props) {
//   const pathname = usePathname();
//   const router = useRouter();

//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);
//   const [loginUrl, setLoginUrl] = useState<string | null>(null);
//   const [questionnaireOpen, setQuestionnaireOpen] = useState(false);

//   const a11yLabel = label ?? "Book this visit on Telegram";
//   const buttonText = loading ? "Opening Telegram..." : a11yLabel;

//   function toFriendlyError(message?: string) {
//     const text = String(message || "").trim();

//     if (!text) {
//       return "We could not start Telegram booking right now. Please try again.";
//     }

//     if (/captcha|robot/i.test(text)) {
//       return "Captcha is currently disabled on the frontend, but the backend is still requiring it. Set RECAPTCHA_ENABLED=false in the backend env and recreate the backend container.";
//     }

//     if (/missing token/i.test(text)) {
//       return "Please sign in again, then retry booking.";
//     }

//     return text;
//   }

//   async function startFlow() {
//     setLoading(true);
//     setError(null);
//     setLoginUrl(null);

//     try {
//       const res = await fetch("/api/rdv/start",   {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//           Accept: "application/json",
//         },
//         body: JSON.stringify({ propertyId }),
//       });

//       const data = (await res.json()) as StartRdvResponse;

//       if (!res.ok) {
//         if (res.status === 401 || data?.code === "AUTH_REQUIRED") {
//           const fallbackPath = pathname || `/properties/${propertyId}`;
//           const fallbackLoginUrl = `/auth/login?next=${encodeURIComponent(fallbackPath)}`;

//           setLoginUrl(data?.loginUrl || fallbackLoginUrl);

//           throw new Error("Please login first to book via Telegram.");
//         }

//         throw new Error(data?.message || "Unable to start the Telegram scheduling flow.");
//       }

//       const deepLink = data.deepLink || data.data?.deepLink || null;

//       if (deepLink) {
//         window.location.href = deepLink;
//         return;
//       }

//       if (data.startToken) {
//         throw new Error(`Open Telegram and send: /start ${data.startToken}`);
//       }

//       throw new Error("Telegram booking did not return a valid link.");
//     } catch (e) {
//       setError(toFriendlyError(e instanceof Error ? e.message : undefined));
//     } finally {
//       setLoading(false);
//     }
//   }

//   function onClick() {
//     if (loading) return;

//     setQuestionnaireOpen(true);
//   }

//   function handleQuestionnaireSubmitted() {
//     startFlow();
//   }

//   return (
//     <div className="grid gap-2">
//       <button
//         type="button"
//         onClick={onClick}
//         disabled={loading}
//         aria-busy={loading}
//         aria-label={buttonText}
//         title={a11yLabel}
//         className={
//           iconOnly
//             ? "inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-2/90 hover:shadow-md"
//             : "inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-2 px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-2/90 hover:shadow-md"
//         }
//       >
//         <i className={loading ? "fa-solid fa-spinner fa-spin text-base" : "fa-brands fa-telegram text-base"} />
//         {iconOnly ? <span className="sr-only">{a11yLabel}</span> : <span>{buttonText}</span>}
//       </button>

//       {error && (
//         <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
//           <p>{error}</p>

//           {loginUrl && (
//             <p className="mt-1">
//               <Link href={loginUrl} className="font-semibold underline hover:no-underline">
//                 Go to Login
//               </Link>
//             </p>
//           )}
//         </div>
//       )}

//       <QuestionnaireDrawer
//         open={questionnaireOpen}
//         onClose={() => setQuestionnaireOpen(false)}
//         questionnaire={property?.questionnaire ?? { id: "", max_questions: 0, questions: [] }}
//         propertyId={propertyId}
//         propertyTitle={property?.title}
//         propertyAddress={property?.address ?? undefined}
//         onSubmitSuccess={handleQuestionnaireSubmitted}
//         onBack={() => setQuestionnaireOpen(false)}
//         onBrowse={() => router.push("/properties")}
//       />
//     </div>
//   );
// }
