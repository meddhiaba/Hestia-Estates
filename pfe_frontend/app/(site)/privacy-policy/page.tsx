import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Hestia Estate collects, processes, and protects personal data.",
};

const privacySections = [
  {
    title: "Data We Collect",
    text: "We may collect contact data (name, email, phone), booking information, and communication details necessary to deliver advisory and appointment services.",
  },
  {
    title: "How Data Is Used",
    text: "Your data is used to manage account access, coordinate consultations, improve recommendations, and support scheduling workflows.",
  },
  {
    title: "Data Sharing",
    text: "We do not sell personal data. Information is shared only with service providers strictly required to deliver platform functions.",
  },
  {
    title: "Security and Retention",
    text: "Reasonable technical and organizational measures are used to protect data. Information is retained only as long as needed for legal and operational purposes.",
  },
];

// Renders the privacy policy page component.
export default function PrivacyPolicyPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(184,111,82,0.16),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Privacy</p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl">Privacy Policy</h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
            This page explains what personal information Hestia Estate processes and how it is handled to keep your
            experience secure and transparent.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16">
        <div className="grid gap-5">
          {privacySections.map((section) => (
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

