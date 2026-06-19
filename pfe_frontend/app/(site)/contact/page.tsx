import type { Metadata } from "next";
import Link from "next/link";
import { ConsultationRequestForm } from "@/features/contact";
import { composeEmailHref } from "@/lib/email";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Hestia Estate for a private consultation about homes, rentals, or investment opportunities.",
};

// Renders the contact page component.
export default function ContactPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(184,111,82,0.16),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Contact</p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl">
            Let&apos;s discuss your next move.
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
            Share your property goals and our team will provide thoughtful, premium guidance aligned with your needs.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-screen-2xl gap-8 px-4 py-16 lg:grid-cols-[.95fr_1.05fr]" id="consultation">
        <div className="space-y-5 rounded-3xl border border-border bg-surface p-7 shadow-sm">
          <h2 className="font-heading text-3xl text-foreground">Consultation details</h2>
          <p className="text-muted">
            Reach us directly or send your request through the consultation form for tailored follow-up.
          </p>

          <div className="space-y-3 text-sm text-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <i className="fa-solid fa-phone" aria-hidden="true" />
              </span>
              +216 XX XXX XXX
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <i className="fa-solid fa-envelope" aria-hidden="true" />
              </span>
              <a
                href={composeEmailHref({
                  to: "contact.hestiaestates@gmail.com",
                  subject: "Consultation request",
                  body: "Hello Hestia team,\n\nI would like to discuss my property project.\n\nDetails:\n",
                  preferGmail: true,
                })}
                target="_blank"
                rel="noreferrer"
                className="break-all hover:underline"
              >
                contact.hestiaestates@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <i className="fa-solid fa-location-dot" aria-hidden="true" />
              </span>
              Tunis, Tunisia
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface-2/45 p-4 text-sm text-muted">
            For property-specific visits, use the scheduling flow directly from any listing page.
            <div className="mt-3">
              <Link href="/properties" className="font-semibold text-brand transition-colors hover:text-brand-2">
                Browse properties
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-7 shadow-sm">
          <h2 className="font-heading text-3xl text-foreground">Request a consultation</h2>
          <p className="mt-2 text-sm text-muted">
            Tell us what you are looking for and we will follow up with personalized options.
          </p>

          <ConsultationRequestForm />
        </div>
      </section>
    </div>
  );
}

