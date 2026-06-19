"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import { formatCurrencyTND } from "@/lib/format";
import {
  ADVISOR_SESSION_STORAGE_KEY,
  deserializeAdvisorSession,
  normalizeRecommendationItems,
  serializeAdvisorSession,
  type AdvisorApiResponse,
  type AdvisorMessage,
  type AdvisorRecommendationItem,
} from "@/features/help-desk/aiAdvisor";
import {
  LANGUAGE_EVENT_NAME,
  LANGUAGE_STORAGE_KEY,
  asLanguage,
  translate,
  type LanguageCode,
} from "@/lib/i18n/dictionary";

type LanguageEvent = CustomEvent<LanguageCode>;

declare global {
  interface WindowEventMap {
    "site-language-change": LanguageEvent;
  }
}

// Creates id.
function createId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// Creates session id.
function createSessionId() {
  return createId("session");
}

// Reads cookie.
function readCookie(name: string) {
  if (typeof document === "undefined") return "";
  const target = `${name}=`;
  for (const rawPart of document.cookie.split(";")) {
    const part = rawPart.trim();
    if (part.startsWith(target)) return decodeURIComponent(part.slice(target.length));
  }
  return "";
}

// Detects locale.
function detectLocale(): LanguageCode {
  if (typeof window === "undefined") return "en";

  try {
    const fromStorage = asLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {}

  const fromCookie = asLanguage(readCookie(LANGUAGE_STORAGE_KEY));
  if (fromCookie) return fromCookie;

  const fromHtml = asLanguage(document.documentElement.lang);
  if (fromHtml) return fromHtml;

  return "en";
}

// Builds welcome message.
function buildWelcomeMessage(locale: LanguageCode): AdvisorMessage {
  const content =
    locale === "fr"
      ? "Decrivez votre situation (famille, budget, zone, achat/location) et je proposerai les meilleurs biens."
      : locale === "ar"
        ? "\u0627\u0643\u062a\u0628 \u0637\u0644\u0628\u0643 (\u0627\u0644\u0639\u0627\u0626\u0644\u0629\u060c \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629\u060c \u0627\u0644\u0648\u0644\u0627\u064a\u0629\u060c \u0634\u0631\u0627\u0621 \u0623\u0648 \u0643\u0631\u0627\u0621) \u0648\u0633\u0623\u0642\u062a\u0631\u062d \u0623\u0641\u0636\u0644 \u0627\u0644\u0639\u0642\u0627\u0631\u0627\u062a."
        : "Tell me your situation (family, budget, area, buy/rent) and I will suggest the best properties.";

  return {
    id: createId("assistant"),
    role: "assistant",
    content,
    createdAt: Date.now(),
  };
}

// Builds error message.
function buildErrorMessage(locale: LanguageCode): string {
  if (locale === "fr") return "Je ne peux pas joindre le moteur IA maintenant. Veuillez reessayer.";
  if (locale === "ar") {
    return "\u062a\u0639\u0630\u0631 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0628\u0645\u062d\u0631\u0643 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064a \u0627\u0644\u0622\u0646. \u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.";
  }
  return "I could not reach the AI engine right now. Please try again.";
}

// Handles to history payload.
function toHistoryPayload(messages: AdvisorMessage[]) {
  // Keep short rolling history to control payload size and keep inference focused.
  return messages.slice(-20).map((message) => ({
    role: message.role,
    content: message.content,
  }));
}

// Renders the ai property advisor component.
export default function AIPropertyAdvisor() {
  const [locale, setLocale] = useState<LanguageCode>("en");
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const detected = detectLocale();
    setLocale(detected);

    // Session restore keeps chat continuity inside the same browser session.
    const stored = deserializeAdvisorSession(
      typeof window !== "undefined"
        ? window.sessionStorage.getItem(ADVISOR_SESSION_STORAGE_KEY)
        : null,
    );

    if (stored) {
      setSessionId(stored.sessionId);
      setMessages(stored.messages.length > 0 ? stored.messages : [buildWelcomeMessage(detected)]);
    } else {
      setSessionId(createSessionId());
      setMessages([buildWelcomeMessage(detected)]);
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    // Handles on language change.
    const onLanguageChange = (event: LanguageEvent) => {
      const next = asLanguage(event.detail) || detectLocale();
      setLocale(next);
    };
    window.addEventListener(LANGUAGE_EVENT_NAME, onLanguageChange);
    return () => window.removeEventListener(LANGUAGE_EVENT_NAME, onLanguageChange);
  }, []);

  useEffect(() => {
    if (!hydrated || !sessionId) return;
    if (typeof window === "undefined") return;

    // Persist after each message so accidental refresh does not wipe active conversation.
    window.sessionStorage.setItem(
      ADVISOR_SESSION_STORAGE_KEY,
      serializeAdvisorSession({ sessionId, messages }),
    );
  }, [hydrated, messages, sessionId]);

  const canSend = useMemo(
    () => input.trim().length > 1 && !loading && sessionId.length > 0,
    [input, loading, sessionId],
  );

  // Handles t.
  const t = (key: string, fallback: string) => translate(locale, key, fallback);

  // Sends current message.
  async function sendCurrentMessage() {
    if (!canSend) return;

    const content = input.trim();
    setInput("");
    setError(null);

    const userMessage: AdvisorMessage = {
      id: createId("user"),
      role: "user",
      content,
      createdAt: Date.now(),
    };

    const optimistic = [...messages, userMessage];
    setMessages(optimistic);
    setLoading(true);

    try {
      const response = await apiFetchClient<AdvisorApiResponse>("/recommendations/chat", {
        method: "POST",
        body: JSON.stringify({
          message: content,
          history: toHistoryPayload(optimistic),
          session_id: sessionId,
          locale,
        }),
      });

      const payload = response.data;
      if (!payload) {
        throw new Error("Empty response");
      }

      const assistantItems: AdvisorRecommendationItem[] =
        payload.mode === "recommendations"
          ? normalizeRecommendationItems(payload.items)
          : [];

      const assistantMessage: AdvisorMessage = {
        id: createId("assistant"),
        role: "assistant",
        content: payload.mode === "clarification" ? payload.question : payload.reply,
        createdAt: Date.now(),
        ...(assistantItems.length > 0 ? { items: assistantItems } : {}),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      const display = toDisplayError(err, buildErrorMessage(locale), {
        context: "AIPropertyAdvisor.sendCurrentMessage",
      });
      setError(display.message);
      setMessages((prev) => [
        ...prev,
        {
          id: createId("assistant"),
          role: "assistant",
          content: buildErrorMessage(locale),
          createdAt: Date.now(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Submits message.
  async function submitMessage(e: React.FormEvent) {
    e.preventDefault();
    await sendCurrentMessage();
  }

  // Handles clear conversation.
  function clearConversation() {
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    setMessages([buildWelcomeMessage(locale)]);
    setError(null);
  }

  return (
    <article className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2/50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            <i className="fa-solid fa-house-chimney-window text-brand" aria-hidden="true" />
            {t("aiAdvisor.badge", "AI Property Advisor")}
          </p>
          <h3 className="mt-3 font-heading text-3xl text-foreground">
            {t("aiAdvisor.title", "Get smart property recommendations")}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {t(
              "aiAdvisor.subtitle",
              "Mention your family profile, budget, and area. You will get multiple matching listings with direct links.",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={clearConversation}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition hover:border-brand/30 hover:text-brand"
        >
          <i className="fa-solid fa-rotate-right" aria-hidden="true" />
          {t("aiAdvisor.reset", "Reset chat")}
        </button>
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-surface-2/35 p-4">
        <div className="grid max-h-[32rem] gap-3 overflow-y-auto pr-1">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`rounded-2xl border px-4 py-3 ${
                message.role === "user"
                  ? "ml-auto max-w-[85%] border-brand/35 bg-brand/10 text-foreground"
                  : "mr-auto max-w-[92%] border-border bg-surface text-foreground"
              }`}
            >
              <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
              {message.items && message.items.length > 0 ? (
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {message.items.map((item) => (
                    <Link
                      key={`${message.id}-${item.property_id}`}
                      href={item.url}
                      className="rounded-xl border border-border bg-surface-2/50 p-3 transition hover:border-brand/30"
                    >
                      <p className="line-clamp-1 text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-1 text-xs text-muted">{formatCurrencyTND(item.price)}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted">{item.why}</p>
                      <p className="mt-2 text-xs font-semibold text-brand">
                        {t("aiAdvisor.openListing", "Open listing")}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <form onSubmit={submitMessage} className="mt-4 grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-foreground">
              {t("aiAdvisor.requestLabel", "Your request")}
            </span>
            <textarea
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendCurrentMessage();
                }
              }}
              placeholder={t(
                "aiAdvisor.placeholder",
                "Example: I am married with 3 kids, budget 1000 DT, looking to rent in Tunis.",
              )}
              className="rounded-2xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand/50 focus:ring-4 focus:ring-brand/15"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={!canSend}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? t("aiAdvisor.thinking", "Thinking...")
                : t("aiAdvisor.getRecommendations", "Get recommendations")}
            </button>
            <p className="text-xs text-muted">
              {t(
                "aiAdvisor.helperText",
                "Press Enter to send, Shift+Enter for a new line. Guest memory is kept for this browser session only.",
              )}
            </p>
          </div>
          {error ? (
            <p className="text-xs text-red-600">{error}</p>
          ) : null}
        </form>
      </div>
    </article>
  );
}
