import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms and conditions for using Hestia Estate services and platform.",
};

const termsSections = [
  {
    title: "Use of Service",
    text: "Hestia Estate provides real-estate listing, consultation, and booking support. By using the platform, you agree to provide accurate information and use services lawfully.",
  },
  {
    title: "Information Accuracy",
    text: "Property details, pricing, and availability are provided for guidance and may change. Final terms are confirmed through direct consultation and signed agreements.",
  },
  {
    title: "Bookings and Communications",
    text: "Appointment requests, Telegram flows, and related notifications are support tools. Confirmation depends on advisor availability and final client validation.",
  },
  {
    title: "Liability",
    text: "Hestia Estate is not liable for losses resulting from third-party service interruptions or outdated listing details. Clients should verify final legal and financial terms independently.",
  },
];

// Renders the terms page component.
export default function TermsPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(85,107,87,0.16),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Legal</p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl">Terms of Use</h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
            These terms describe how Hestia Estate services should be used and the responsibilities of both clients
            and platform operators.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16">
        <div className="grid gap-5">
          {termsSections.map((section) => (
            <article key={section.title} className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="font-heading text-2xl text-foreground">{section.title}</h2>
              <p className="mt-2 text-sm leading-7 text-muted">{section.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

