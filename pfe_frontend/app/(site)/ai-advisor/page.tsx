import type { Metadata } from "next";
import { AIPropertyAdvisor } from "@/features/help-desk";

export const metadata: Metadata = {
  title: "AI Advisor",
  description: "Smart multilingual property recommendations tailored to family profile, budget, and location.",
};

// Renders the ai advisor page component.
export default function AIAdvisorPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(183,154,91,0.16),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="aiAdvisor.page.badge">
            AI Assistant
          </p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl" data-i18n="aiAdvisor.page.title">
            Property Advisor
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted" data-i18n="aiAdvisor.page.subtitle">
            Describe your needs and get ranked property options with clear matching reasons.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-10">
        <AIPropertyAdvisor />
      </section>
    </div>
  );
}
