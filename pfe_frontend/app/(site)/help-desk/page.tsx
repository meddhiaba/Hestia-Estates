import type { Metadata } from "next";
import Link from "next/link";
import { HelpDeskTabs } from "@/features/help-desk";

export const metadata: Metadata = {
  title: "Help Desk",
  description: "Client support center for account, booking, and consultation assistance.",
};

const supportTopics = [
  {
    icon: "fa-solid fa-user-lock",
    title: "Account Access",
    text: "Login, signup, password reset, and session recovery guidance.",
    href: "/auth/login",
  },
  {
    icon: "fa-solid fa-calendar-check",
    title: "Appointments",
    text: "Booking, rescheduling, cancellation, and confirmation support.",
    href: "/properties",
  },
  {
    icon: "fa-solid fa-comments",
    title: "Telegram & Sync",
    text: "Help with account sync, bot access, and dashboard linkage issues.",
    href: "/account",
  },
];

// Renders the help desk page component.
export default function HelpDeskPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(183,154,91,0.16),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Support</p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl">Help Desk</h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
            Describe the issue and get ranked fixes instantly, then escalate with a structured message only if needed.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-12">
        <div className="grid gap-5 md:grid-cols-3">
          {supportTopics.map((topic) => (
            <article key={topic.title} className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <i className={topic.icon} aria-hidden="true" />
              </span>
              <h2 className="mt-3 font-heading text-2xl text-foreground">{topic.title}</h2>
              <p className="mt-2 text-sm leading-7 text-muted">{topic.text}</p>
              <div className="mt-4">
                <Link href={topic.href} className="text-sm font-semibold text-brand hover:underline">
                  Open related flow
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8">
          <HelpDeskTabs />
        </div>

        <div className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-heading text-3xl text-foreground">Need direct assistance?</h2>
          <p className="mt-2 text-sm text-muted">
            If the smart assistant did not solve it, contact us with your account email, timestamp, and generated
            issue summary for faster handling.
          </p>
          <div className="mt-4">
            <Link
              href="/contact#consultation"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
