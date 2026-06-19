"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { apiFetchClient } from "@/lib/api/client";

type SupportAction = {
  label: string;
  href: string;
  icon: string;
};

type SupportArticle = {
  id: string;
  category: "Account" | "Security" | "Appointments" | "Telegram" | "Listings" | "Technical";
  goal: "login" | "signup" | "booking" | "reset" | "telegram" | "general";
  title: string;
  summary: string;
  steps: string[];
  keywords: string[];
  actions: SupportAction[];
};

const knowledgeBase: SupportArticle[] = [
  {
    id: "login-verification",
    category: "Account",
    goal: "login",
    title: "I can log in but the verification step blocks me",
    summary: "Check code delivery first, then retry with the same email and a fresh code.",
    steps: [
      "Use the same email used at login when entering the verification code.",
      "Check spam/junk inbox and wait up to two minutes for code delivery.",
      "Request a new code and use the latest code only.",
      "If blocked again, reset password once and retry login to refresh the auth flow.",
    ],
    keywords: ["login", "verification", "code", "email", "blocked", "cannot sign in"],
    actions: [
      { label: "Open Login", href: "/auth/login", icon: "fa-solid fa-right-to-bracket" },
      { label: "Reset Password", href: "/auth/forgot-password", icon: "fa-solid fa-key" },
    ],
  },
  {
    id: "signup-captcha",
    category: "Security",
    goal: "signup",
    title: "Signup says captcha is missing or invalid",
    summary: "Complete the reCAPTCHA checkbox before submit and avoid stale page sessions.",
    steps: [
      "Tick the reCAPTCHA checkbox before creating the account.",
      "If it fails, refresh the page to get a new captcha session.",
      "Disable VPN/ad-block for this page if captcha does not render.",
      "Use latest Chrome/Edge/Firefox and retry.",
    ],
    keywords: ["signup", "register", "captcha", "robot", "invalid", "missing token"],
    actions: [
      { label: "Open Signup", href: "/auth/register", icon: "fa-solid fa-user-plus" },
      { label: "Browse Properties", href: "/properties", icon: "fa-solid fa-house" },
    ],
  },
  {
    id: "booking-flow",
    category: "Appointments",
    goal: "booking",
    title: "I cannot complete a visit booking",
    summary: "Use listing page booking controls and ensure your account session is active.",
    steps: [
      "Open the property page and use the booking/consultation action directly from there.",
      "Sign in again if session expired before final booking submit.",
      "Choose an available time slot and confirm details before sending request.",
      "If a slot disappears, pick the next open slot and submit again.",
    ],
    keywords: ["book", "booking", "appointment", "visit", "schedule", "time slot"],
    actions: [
      { label: "Browse Properties", href: "/properties", icon: "fa-solid fa-house" },
      { label: "Open Dashboard", href: "/dashboard", icon: "fa-solid fa-chart-line" },
    ],
  },
  {
    id: "reset-password-help",
    category: "Security",
    goal: "reset",
    title: "Password reset email/code did not arrive",
    summary: "Request a new reset and verify the exact email used at registration.",
    steps: [
      "Submit reset request from forgot-password with your registered email.",
      "Check spam/junk and wait two minutes before requesting again.",
      "Use the newest reset code only when setting a new password.",
      "If still failing, contact support with your account email and timestamp.",
    ],
    keywords: ["password", "reset", "forgot", "email not received", "code not received"],
    actions: [
      { label: "Forgot Password", href: "/auth/forgot-password", icon: "fa-solid fa-unlock-keyhole" },
      { label: "Reset Screen", href: "/auth/reset-password", icon: "fa-solid fa-shield-halved" },
    ],
  },
  {
    id: "telegram-linking",
    category: "Telegram",
    goal: "telegram",
    title: "Telegram ID or bot sync is missing",
    summary: "Telegram is linked from bot access flow, not manual signup field entry.",
    steps: [
      "Open the Telegram bot from website call-to-action and start interaction once.",
      "Allow the bot to identify your account from that session.",
      "Return to dashboard/account and verify linkage after refresh.",
      "If mismatch appears, contact support and share your Telegram username.",
    ],
    keywords: ["telegram", "bot", "id missing", "sync", "link account", "chat"],
    actions: [
      { label: "Open Account", href: "/account", icon: "fa-solid fa-user" },
      { label: "Browse Properties", href: "/properties", icon: "fa-solid fa-house" },
    ],
  },
  {
    id: "dashboard-empty",
    category: "Technical",
    goal: "general",
    title: "Dashboard looks empty after login",
    summary: "A stale session or new account with no activity can show minimal data at first.",
    steps: [
      "Refresh once after login to sync account data.",
      "Book or save one property and reload dashboard cards/charts.",
      "Sign out and sign in again if values still look unchanged.",
      "If issue continues, report browser + time of incident.",
    ],
    keywords: ["dashboard", "empty", "no data", "charts", "not loading", "blank"],
    actions: [
      { label: "Open Dashboard", href: "/dashboard", icon: "fa-solid fa-gauge" },
      { label: "Sign In Again", href: "/auth/login", icon: "fa-solid fa-right-to-bracket" },
    ],
  },
  {
    id: "listing-assistance",
    category: "Listings",
    goal: "general",
    title: "I need help choosing between listings",
    summary: "Use compare and consultation tools to speed up decision making.",
    steps: [
      "Save top listings and compare core specs side by side.",
      "Check transaction type, location, and visit availability first.",
      "Use contact consultation for shortlisting with an advisor.",
      "Book visits only for your strongest shortlist to save time.",
    ],
    keywords: ["compare", "listing", "property choice", "which house", "consultation"],
    actions: [
      { label: "Compare Listings", href: "/compare", icon: "fa-solid fa-code-compare" },
      { label: "Browse Properties", href: "/properties", icon: "fa-solid fa-house" },
    ],
  },
  {
    id: "session-expired",
    category: "Account",
    goal: "login",
    title: "Session expired and actions fail",
    summary: "Re-authenticate then retry action from the original page.",
    steps: [
      "Open login and sign in again to create a fresh session.",
      "Return to the same page and repeat the action once.",
      "Avoid multiple open tabs during critical booking actions.",
      "If still failing, clear browser cache/cookies for this site and retry.",
    ],
    keywords: ["session", "expired", "token", "unauthorized", "401", "login again"],
    actions: [
      { label: "Open Login", href: "/auth/login", icon: "fa-solid fa-right-to-bracket" },
      { label: "Help Desk", href: "/help-desk", icon: "fa-solid fa-circle-question" },
    ],
  },
];

const goals = [
  { key: "general", label: "General help", icon: "fa-solid fa-compass" },
  { key: "login", label: "Login issue", icon: "fa-solid fa-right-to-bracket" },
  { key: "signup", label: "Signup issue", icon: "fa-solid fa-user-plus" },
  { key: "booking", label: "Booking issue", icon: "fa-solid fa-calendar-check" },
  { key: "reset", label: "Reset password", icon: "fa-solid fa-key" },
  { key: "telegram", label: "Telegram sync", icon: "fa-brands fa-telegram" },
] as const;

const categories = ["All", "Account", "Security", "Appointments", "Telegram", "Listings", "Technical"] as const;

// Handles tokenize.
function tokenize(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

// Handles score article.
function scoreArticle(
  article: SupportArticle,
  queryTokens: string[],
  category: (typeof categories)[number],
  goal: (typeof goals)[number]["key"],
) {
  let score = 0;
  const haystack = `${article.title} ${article.summary} ${article.keywords.join(" ")} ${article.steps.join(" ")}`.toLowerCase();

  for (const token of queryTokens) {
    if (article.title.toLowerCase().includes(token)) {
      score += 4;
      continue;
    }
    if (article.keywords.some((keyword) => keyword.toLowerCase().includes(token))) {
      score += 3;
      continue;
    }
    if (haystack.includes(token)) {
      score += 1;
    }
  }

  if (category !== "All" && article.category === category) score += 3;
  if (goal !== "general" && article.goal === goal) score += 3;

  return score;
}

// Renders the smart help desk component.
export default function SmartHelpDesk() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<(typeof categories)[number]>("All");
  const [selectedGoal, setSelectedGoal] = useState<(typeof goals)[number]["key"]>("general");
  const [isUrgent, setIsUrgent] = useState(false);
  const [supportName, setSupportName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [issueDetails, setIssueDetails] = useState("");
  const [hasTriedRefresh, setHasTriedRefresh] = useState(false);
  const [hasCheckedEmailSpam, setHasCheckedEmailSpam] = useState(false);
  const [hasRetriedFromSingleTab, setHasRetriedFromSingleTab] = useState(false);
  const [isSendingSupport, setIsSendingSupport] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const rankedArticles = useMemo(() => {
    const queryTokens = tokenize(query);

    const scored = knowledgeBase
      .map((article) => ({
        article,
        score: scoreArticle(article, queryTokens, selectedCategory, selectedGoal),
      }))
      .filter((item) => {
        if (queryTokens.length === 0) {
          return selectedCategory === "All"
            ? selectedGoal === "general" || item.article.goal === selectedGoal
            : item.article.category === selectedCategory;
        }
        return item.score > 0;
      })
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0 && queryTokens.length > 0) {
      return knowledgeBase
        .filter((item) => selectedCategory === "All" || item.category === selectedCategory)
        .slice(0, 4)
        .map((article) => ({ article, score: 0 }));
    }

    return scored;
  }, [query, selectedCategory, selectedGoal]);

  const topMatches = rankedArticles.slice(0, 4);

  const supportSummary = useMemo(() => {
    if (!issueDetails.trim()) return "";

    const selectedGoalLabel = goals.find((goal) => goal.key === selectedGoal)?.label || "General help";

    return [
      `Issue type: ${selectedGoalLabel}`,
      `Category: ${selectedCategory}`,
      `Urgency: ${isUrgent ? "Urgent / blocked now" : "Normal"}`,
      `Search query: ${query.trim() || "N/A"}`,
      `Checks done: refresh=${hasTriedRefresh ? "yes" : "no"}, spam-folder=${hasCheckedEmailSpam ? "yes" : "no"}, single-tab-retry=${hasRetriedFromSingleTab ? "yes" : "no"}`,
      `Details: ${issueDetails.trim()}`,
    ].join("\n");
  }, [
    hasCheckedEmailSpam,
    hasRetriedFromSingleTab,
    hasTriedRefresh,
    isUrgent,
    issueDetails,
    query,
    selectedCategory,
    selectedGoal,
  ]);

  // Handles send support.
  async function handleSendSupport() {
    if (isSendingSupport) return;

    const details = supportSummary || issueDetails.trim();
    if (!details) {
      setSendFeedback({ type: "error", text: "Please add issue details before sending." });
      return;
    }

    const email = supportEmail.trim();
    if (!email) {
      setSendFeedback({ type: "error", text: "Please add your email so support can reply to you." });
      return;
    }

    const nameParts = supportName.trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || "Support";
    const lastName = nameParts.slice(1).join(" ") || "User";

    setIsSendingSupport(true);
    setSendFeedback(null);

    try {
      const response = await apiFetchClient<{ success: boolean; message: string }>("/contact/consultation", {
        method: "POST",
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          message: details,
        }),
      });

      setSendFeedback({ type: "success", text: response.message || "Support message sent successfully." });
    } catch (error: unknown) {
      const fallback = "Could not send support message right now. Please try again.";
      if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
        setSendFeedback({ type: "error", text: error.message || fallback });
      } else {
        setSendFeedback({ type: "error", text: fallback });
      }
    } finally {
      setIsSendingSupport(false);
    }
  }

  return (
    <div className="space-y-6">
      <article className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2/50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              <i className="fa-solid fa-brain text-brand" aria-hidden="true" />
              Smart Assistant
            </p>
            <h2 className="mt-3 font-heading text-3xl text-foreground">Find the fastest fix</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Describe your issue in plain language, and we rank the most relevant support steps instantly.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/50 px-3 py-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isUrgent}
              onChange={(e) => setIsUrgent(e.target.checked)}
              className="size-4 rounded border-border accent-brand"
            />
            I am blocked now
          </label>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_.9fr]">
          <div className="space-y-3">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium text-foreground">What is happening?</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                </span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Example: verification code not received after login"
                  className="h-12 w-full rounded-2xl border border-border bg-surface px-11 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-brand/50 focus:ring-4 focus:ring-brand/15"
                />
              </div>
            </label>

            <div className="flex flex-wrap gap-2">
              {goals.map((goal) => (
                <button
                  key={goal.key}
                  type="button"
                  onClick={() => setSelectedGoal(goal.key)}
                  className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
                    selectedGoal === goal.key
                      ? "border-brand/50 bg-brand/10 text-brand"
                      : "border-border bg-surface text-foreground hover:border-brand/30 hover:text-brand"
                  }`}
                >
                  <i className={goal.icon} aria-hidden="true" />
                  {goal.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface-2/35 p-4">
            <p className="text-sm font-semibold text-foreground">Filter by area</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex h-9 items-center rounded-lg border px-3 text-xs font-semibold uppercase tracking-wide transition ${
                    selectedCategory === category
                      ? "border-brand/40 bg-brand/10 text-brand"
                      : "border-border bg-surface text-muted hover:border-brand/25 hover:text-foreground"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">
              Matches found: <span className="font-semibold text-foreground">{rankedArticles.length}</span>
            </p>
          </div>
        </div>
      </article>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <article className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <h3 className="font-heading text-2xl text-foreground">Best matches for your issue</h3>
          <p className="mt-1 text-sm text-muted">
            Suggestions are ranked using your query, selected goal, and support category.
          </p>

          <div className="mt-4 grid gap-3">
            {topMatches.length > 0 ? (
              topMatches.map(({ article, score }) => (
                <details key={article.id} className="group rounded-2xl border border-border bg-surface-2/45 p-4">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-foreground">{article.title}</p>
                      <p className="mt-1 text-sm text-muted">{article.summary}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-muted">
                      {score > 0 ? `Score ${score}` : "Recommended"}
                    </span>
                  </summary>

                  <div className="mt-4 space-y-3">
                    <ol className="grid gap-2 text-sm text-foreground">
                      {article.steps.map((step) => (
                        <li key={step} className="flex items-start gap-2">
                          <span className="mt-1 inline-block size-2 rounded-full bg-brand" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {article.actions.map((action) => (
                        <Link
                          key={`${article.id}-${action.href}-${action.label}`}
                          href={action.href}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition hover:border-brand/30 hover:text-brand"
                        >
                          <i className={action.icon} aria-hidden="true" />
                          {action.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </details>
              ))
            ) : (
              <div className="rounded-2xl border border-border bg-surface-2/55 px-4 py-6 text-sm text-muted">
                No exact match yet. Try simpler keywords like <span className="font-medium text-foreground">login</span>,
                <span className="font-medium text-foreground"> booking</span>, or
                <span className="font-medium text-foreground"> reset password</span>.
              </div>
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <h3 className="font-heading text-2xl text-foreground">Smart support message</h3>
          <p className="mt-1 text-sm text-muted">
            Add a short description and we format a clean support summary you can send directly.
          </p>

          <div className="mt-4 grid gap-3">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium text-foreground">Issue details</span>
              <textarea
                rows={5}
                value={issueDetails}
                onChange={(e) => setIssueDetails(e.target.value)}
                placeholder="Describe what you clicked, what you expected, and what happened."
                className="rounded-2xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand/50 focus:ring-4 focus:ring-brand/15"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-sm font-medium text-foreground">Your name (optional)</span>
                <input
                  type="text"
                  value={supportName}
                  onChange={(e) => setSupportName(e.target.value)}
                  placeholder="First and last name"
                  className="h-11 rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand/50 focus:ring-4 focus:ring-brand/15"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-sm font-medium text-foreground">Your email</span>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand/50 focus:ring-4 focus:ring-brand/15"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-border bg-surface-2/35 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Quick checks done</p>
              <div className="mt-2 grid gap-2 text-sm text-foreground">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasTriedRefresh}
                    onChange={(e) => setHasTriedRefresh(e.target.checked)}
                    className="size-4 rounded border-border accent-brand"
                  />
                  Refreshed page and retried once
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasCheckedEmailSpam}
                    onChange={(e) => setHasCheckedEmailSpam(e.target.checked)}
                    className="size-4 rounded border-border accent-brand"
                  />
                  Checked spam/junk email folder
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasRetriedFromSingleTab}
                    onChange={(e) => setHasRetriedFromSingleTab(e.target.checked)}
                    className="size-4 rounded border-border accent-brand"
                  />
                  Retried from one browser tab only
                </label>
              </div>
            </div>

            {supportSummary ? (
              <div className="rounded-2xl border border-border bg-surface-2/55 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Generated summary</p>
                <pre className="mt-2 whitespace-pre-wrap text-sm text-foreground">{supportSummary}</pre>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-surface-2/45 p-3 text-sm text-muted">
                Write issue details to generate a support-ready summary.
              </div>
            )}

            {sendFeedback ? (
              <div
                className={`rounded-2xl border p-3 text-sm ${
                  sendFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {sendFeedback.text}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSendSupport}
                disabled={isSendingSupport}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSendingSupport ? "Sending..." : "Send to Support"}
              </button>
              <Link
                href="/auth/login"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:border-brand/30 hover:text-brand"
              >
                Return to Login
              </Link>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
