import { NextResponse } from "next/server";

import { apiFetchServer } from "@/lib/api/server";
import { ApiError, type ApiItemSuccess } from "@/lib/api/types";
import type { Property } from "@/lib/models";

interface MeResponse {
  id: string;
  email: string;
}

type BackendStartLinkResponse = {
  startToken: string;
  deepLink: string | null;
  expiresAt: string;
  tokenType: "opaque";
};

interface StartLinkApiResponse {
  success: boolean;
  data: BackendStartLinkResponse;
}

type ApiErrorFieldWithCodes = {
  codes?: unknown;
};

const LEGACY_TELEGRAM_BOT_USERNAMES = new Set([
  "darna_immo_assistant_bot",
  "hestia_estate_bot",
]);
const CURRENT_TELEGRAM_BOT_USERNAME = "Hestia_Estates_Bot";

function parseBooleanEnv(value: unknown) {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined) return null;

  const normalized = String(value).trim().toLowerCase();

  if (["true", "1", "yes", "y", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "n", "off"].includes(normalized)) return false;

  return null;
}

// Returns client from request.
export async function getClientFromRequest(): Promise<string | null> {
  try {
    const me = await apiFetchServer<ApiItemSuccess<MeResponse>>("/auth/me");
    return me.data.id || null;
  } catch {
    return null;
  }
}

// Returns n8n base url.
function getN8nBaseUrl() {
  const base = process.env.N8N_BASE_URL || process.env.N8N_URL || process.env.N8N_WEBHOOK_BASE_URL;
  if (!base) return null;
  return base.replace(/\/+$/, "");
}

// Handles is n8 n in test mode.
function isN8NInTestMode() {
  return parseBooleanEnv(process.env.n8ntest) === true ? "webhook-test" : "webhook";
}

// Returns whether the response likely came from a missing n8n test webhook.
function isMissingTestWebhook(status: number, body: unknown) {
  if (status === 404) return true;

  if (!body || typeof body !== "object") return false;

  const message =
    "message" in body && typeof body.message === "string"
      ? body.message
      : "error" in body && typeof body.error === "string"
        ? body.error
        : "";

  return /unknown webhook|not registered/i.test(message);
}

// Parses json safe.
async function parseJsonSafe(res: Response) {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

// Resolves telegram bot username.
function resolveTelegramBotUsername(value?: string) {
  // Handles normalized.
  const normalized = (value || "").replace(/^@/, "").trim();
  if (!normalized) return CURRENT_TELEGRAM_BOT_USERNAME;
  if (LEGACY_TELEGRAM_BOT_USERNAMES.has(normalized.toLowerCase())) {
    // Force migration to the current bot identity to avoid dead links from old usernames.
    return CURRENT_TELEGRAM_BOT_USERNAME;
  }
  return normalized;
}

// Builds fallback start payload.
function buildFallbackStartPayload(startToken: string, telegramBotUsername?: string) {
  // Handles username.
  const username = (telegramBotUsername || "").replace(/^@/, "").trim();

  return {
    ok: true,
    startToken,
    deepLink: username ? `https://t.me/${username}?start=${startToken}` : null,
    telegramLinked: false,
    message: username
      ? "Hestia booking link is ready. Open Telegram and continue from the bot."
      : `Hestia booking is ready. Open Telegram and send /start ${startToken}`,
    fallback: true,
  };
}

// Renders the post component.
export async function POST(req: Request) {
  const n8nBase = getN8nBaseUrl();
  if (!n8nBase) {
    console.error("[/api/rdv/start] Missing n8n base URL env var (N8N_BASE_URL/N8N_URL/N8N_WEBHOOK_BASE_URL).");
    return NextResponse.json(
      { ok: false, message: "Booking is temporarily unavailable. Please try again shortly." },
      { status: 500 }
    );
  }

  // Handles payload.
  const payload = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const forwardedFor = req.headers.get("x-forwarded-for");
  const userAgent = req.headers.get("user-agent");
  const requestedPropertyId =
    payload && typeof payload.propertyId === "string" ? payload.propertyId : null;
  const loginNext = requestedPropertyId ? `/properties/${requestedPropertyId}` : "/properties";
  const loginUrl = `/auth/login?next=${encodeURIComponent(loginNext)}`;

  const clientId = await getClientFromRequest();
  if (!clientId || typeof clientId !== "string") {
    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_REQUIRED",
        message: "Please login first to continue with Telegram booking.",
        loginUrl,
      },
      { status: 401 }
    );
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ ok: false, message: "Invalid request. Please try again." }, { status: 400 });
  }

  const propertyId = typeof payload.propertyId === "string" ? payload.propertyId : null;
  if (!propertyId) {
    return NextResponse.json(
      { ok: false, message: "Missing required field: propertyId." },
      { status: 400 }
    );
  }

  let property: Property | null = null;
  try {
    const res = await apiFetchServer<ApiItemSuccess<Property>>(`/properties/${propertyId}`);
    property = res.data;
  } catch {
    // Keep going with payload fallbacks.
  }

  const telegramBotUsername = resolveTelegramBotUsername(
    typeof payload.telegramBotUsername === "string"
      ? payload.telegramBotUsername
      : process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME
  );

  const agentCalendarId =
    (property?.agent?.google_calendar_id && String(property.agent.google_calendar_id)) ||
    (typeof payload.agentCalendarId === "string" ? payload.agentCalendarId : null) ||
    "primary";

  let startLinkData: BackendStartLinkResponse;

  try {
    const res = await apiFetchServer<StartLinkApiResponse>("/integrations/telegram/start-link", {
      method: "POST",
      headers: {
        ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
        ...(userAgent ? { "user-agent": userAgent } : {}),
      },
      body: JSON.stringify({
        clientId,
        propertyId,
        propertyTitle:
          property?.title ?? (typeof payload.propertyTitle === "string" ? payload.propertyTitle : null),
        propertyAddress:
          property?.address ?? (typeof payload.propertyAddress === "string" ? payload.propertyAddress : null),
        agentId:
          property?.agent?.id ?? (typeof payload.agentId === "string" ? payload.agentId : null),
        agentEmail:
          property?.agent?.email ?? (typeof payload.agentEmail === "string" ? payload.agentEmail : null),
        agentCalendarId,
        telegramBotUsername,
        recaptchaToken: typeof payload.recaptchaToken === "string" ? payload.recaptchaToken : null,
      }),
    });

    startLinkData = res.data;
  } catch (error) {
    if (error instanceof ApiError) {
      const rawCodes = Array.isArray(error.errors)
        ? error.errors.flatMap((item) => {
            const field = item as ApiErrorFieldWithCodes;
            return Array.isArray(field.codes) ? field.codes : [];
          })
        : [];
      const captchaCodes = rawCodes.filter((code): code is string => typeof code === "string");
      const isCaptchaError = /captcha|robot/i.test(error.message) || captchaCodes.length > 0;
      const hasExpiredCaptcha = captchaCodes.includes("timeout-or-duplicate");
      const hasInvalidSecret = captchaCodes.some((code) =>
        code === "invalid-input-secret" || code === "missing-input-secret"
      );
      const hasInvalidResponse = captchaCodes.some((code) =>
        code === "invalid-input-response" || code === "missing-input-response"
      );
      const message = hasInvalidSecret
        ? "Security check is misconfigured on the server. Update the live reCAPTCHA keys."
        : hasExpiredCaptcha
          ? "Security check expired. Please tick the captcha again, then retry."
          : isCaptchaError
            ? "Security check failed. Please confirm captcha and try again."
            : error.message || "We could not start Telegram booking right now. Please try again.";
      const status = error.status >= 400 && error.status < 600 ? error.status : 500;
      const code = hasInvalidSecret
        ? "CAPTCHA_MISCONFIGURED"
        : hasExpiredCaptcha
          ? "CAPTCHA_EXPIRED"
          : hasInvalidResponse
            ? "CAPTCHA_RETRY_REQUIRED"
            : undefined;

      console.error("[/api/rdv/start] Backend start link rejected request", {
        status,
        message: error.message,
        captchaCodes,
      });

      return NextResponse.json({ ok: false, message, code }, { status });
    }

    console.error("[/api/rdv/start] Failed to generate secure Telegram start link", error);
    return NextResponse.json(
      {
        ok: false,
        message: "We could not start Telegram booking right now. Please try again.",
      },
      { status: 500 }
    );
  }

  const preferredWebhookType = isN8NInTestMode();
  const webhookTypes =
    preferredWebhookType === "webhook-test" ? ["webhook-test", "webhook"] : ["webhook"];

  for (const webhookType of webhookTypes) {
    const webhookUrl = `${n8nBase}/${webhookType}/rdv/start`;

    let res: Response;
    try {
      res = await fetch(webhookUrl, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          propertyId,
          startToken: startLinkData.startToken,
          telegramBotUsername,
        }),
      });
    } catch {
      if (webhookType === "webhook-test" && webhookTypes.length > 1) {
        continue;
      }

      // Soft-fail strategy: even if n8n is down, we still return a usable Telegram deep-link fallback.
      const fallback = buildFallbackStartPayload(startLinkData.startToken, telegramBotUsername);
      return NextResponse.json(fallback);
    }

    const json = await parseJsonSafe(res);

    if (!res.ok) {
      if (
        webhookType === "webhook-test" &&
        webhookTypes.length > 1 &&
        isMissingTestWebhook(res.status, json)
      ) {
        continue;
      }

      if ([404, 408, 429, 500, 502, 503, 504].includes(res.status)) {
        const fallback = buildFallbackStartPayload(startLinkData.startToken, telegramBotUsername);
        return NextResponse.json({
          ...fallback,
          fallbackReason: `n8n webhook error (${res.status})`,
        });
      }

      console.error("[/api/rdv/start] n8n webhook error", { status: res.status, details: json });
      return NextResponse.json(
        { ok: false, message: "We could not complete booking right now. Please try again." },
        { status: res.status }
      );
    }

    if (!json || typeof json !== "object") {
      const fallback = buildFallbackStartPayload(startLinkData.startToken, telegramBotUsername);
      return NextResponse.json(fallback);
    }

    return NextResponse.json(json);
  }

  const fallback = buildFallbackStartPayload(startLinkData.startToken, telegramBotUsername);
  return NextResponse.json(fallback);
}

