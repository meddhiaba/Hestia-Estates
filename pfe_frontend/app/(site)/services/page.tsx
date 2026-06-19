import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Explore Hestia Estate services across sales, luxury homes, advisory, rentals, and investments.",
};

const services = [
  {
    title: "Property Sales",
    text: "Strategic positioning, pricing guidance, and calm negotiation support for successful transactions.",
  },
  {
    title: "Luxury Homes",
    text: "Curated access to elegant residences selected for architecture, quality, and lifestyle value.",
  },
  {
    title: "Investment Opportunities",
    text: "Data-informed property options aligned with long-term growth and portfolio objectives.",
  },
  {
    title: "Rental Guidance",
    text: "Practical support for lease decisions, location fit, and tenant-ready property selection.",
  },
  {
    title: "Property Advisory",
    text: "Independent consultation to clarify opportunities, risks, and timing before you commit.",
  },
  {
    title: "Seller Representation",
    text: "Premium listing presentation, buyer qualification, and full-cycle representation for sellers.",
  },
];

// Renders the services page component.
export default function ServicesPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(85,107,87,0.14),transparent_60%)]">
        <div className="mx-auto max-w-screen-2xl px-4 py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Services</p>
          <h1 className="mt-2 font-heading text-5xl leading-tight text-foreground sm:text-6xl">
            Tailored real estate support.
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
            From first-time buyers to seasoned investors, Hestia Estate provides refined guidance and personalized
            strategy at every stage.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16">
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <article key={service.title} className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="font-heading text-2xl text-foreground">{service.title}</h2>
              <p className="mt-3 text-sm leading-7 text-muted">{service.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 rounded-3xl border border-border bg-surface-2/45 p-8">
          <h3 className="font-heading text-3xl text-foreground">Need personalized guidance?</h3>
          <p className="mt-2 max-w-2xl text-muted">
            Book a private consultation and receive recommendations shaped around your timeline, budget, and priorities.
          </p>
          <div className="mt-5">
            <Link
              href="/properties"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90"
            >
              Explore Properties
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

