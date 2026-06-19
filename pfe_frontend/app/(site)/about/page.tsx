import Image from "next/image";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "Discover the Hestia Estate story, values, and refined approach to real estate.",
};

const principles = [
  {
    icon: "fa-solid fa-heart",
    title: "Warmth",
    text: "We guide every client with care, patience, and human attention.",
  },
  {
    icon: "fa-solid fa-scale-balanced",
    title: "Clarity",
    text: "Transparent recommendations and honest communication at every step.",
  },
  {
    icon: "fa-solid fa-gem",
    title: "Timeless Quality",
    text: "We prioritize properties and decisions that stand the test of time.",
  },
];

// Renders the about page component.
export default function AboutPage() {
  return (
    <div className="bg-surface">
      <section className="border-b border-border bg-[radial-gradient(circle_at_top,rgba(183,154,91,0.16),transparent_58%)]">
        <div className="mx-auto grid max-w-screen-2xl gap-10 px-4 py-14 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:py-18">
          <div className="space-y-4">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">About Hestia Estate</p>
            <h1 className="font-heading text-5xl leading-tight text-foreground sm:text-6xl">Refined living starts with trust.</h1>
            <p className="max-w-2xl text-lg leading-8 text-muted">
              Hestia Estate is a refined real estate brand built on trust, warmth, and timeless living. We help
              clients discover homes and investment opportunities with clarity, confidence, and a premium level of
              care.
            </p>
          </div>

          <div className="overflow-hidden rounded-[2rem] border border-border bg-surface shadow-lg shadow-foreground/10">
            <Image
              src="/images/hestia/lifestyle-hestia-home.jpg"
              alt="Hestia Estate lifestyle image"
              width={1500}
              height={1000}
              sizes="(max-width: 1024px) 100vw, 46vw"
              quality={58}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16">
        <div className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Our Principles</p>
          <h2 className="font-heading text-4xl text-foreground">How we serve our clients</h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {principles.map((item) => (
            <article key={item.title} className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
              <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                <i className={item.icon} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-heading text-2xl text-foreground">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted">{item.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

