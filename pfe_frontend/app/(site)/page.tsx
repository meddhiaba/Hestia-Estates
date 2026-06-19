import Image from "next/image";
import Link from "next/link";
import { FadeIn } from "@/components/animations/FadeIn";
import { SlideUp } from "@/components/animations/SlideUp";
import { StaggerContainer, StaggerItem } from "@/components/animations/StaggerContainer";

import { SmartFeaturedProperties } from "@/features/properties";

const whyChooseItems = [
  {
    icon: "fa-solid fa-shield-halved",
    title: "Trusted Guidance",
    titleKey: "why.trusted.title",
    text: "Every decision is supported by clear advice, local expertise, and thoughtful attention to detail.",
    textKey: "why.trusted.text",
  },
  {
    icon: "fa-solid fa-key",
    title: "Curated Opportunities",
    titleKey: "why.curated.title",
    text: "From elegant homes to high-potential investments, we present opportunities aligned with your goals.",
    textKey: "why.curated.text",
  },
  {
    icon: "fa-solid fa-handshake",
    title: "Premium Care",
    titleKey: "why.premium.title",
    text: "You receive calm, responsive support through every stage, from first visit to final signature.",
    textKey: "why.premium.text",
  },
];

const services = [
  { key: "services.sales", label: "Property Sales" },
  { key: "services.luxury", label: "Luxury Homes" },
  { key: "services.investment", label: "Investment Opportunities" },
  { key: "services.rental", label: "Rental Guidance" },
  { key: "services.advisory", label: "Property Advisory" },
  { key: "services.seller", label: "Seller Representation" },
];

const testimonials = [
  {
    quote:
      "Hestia Estate made the process feel effortless. The advice was clear, the service was warm, and every step felt considered.",
    quoteKey: "testimonials.quote1",
    author: "Private Client",
    authorKey: "testimonials.author1",
  },
  {
    quote:
      "We found the right investment with confidence. Their market guidance and discretion were exceptional.",
    quoteKey: "testimonials.quote2",
    author: "Investor Client",
    authorKey: "testimonials.author2",
  },
];

// Renders the home page component.
export default async function HomePage() {
  return (
    <div className="bg-surface">
      <section className="relative overflow-hidden border-b border-border">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(183,154,91,0.18),transparent_55%)]" />
        <div className="pointer-events-none absolute -left-16 top-20 h-56 w-56 rounded-full bg-brand/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-10 h-64 w-64 rounded-full bg-brand-2/10 blur-3xl" />
        {/* Optional texture/background image placeholder:
            Add a subtle texture file at /public/images/hestia/hero-texture.png and use it as a low-opacity overlay. */}

        <div className="mx-auto grid max-w-screen-2xl gap-10 px-4 pb-16 pt-14 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:pt-20">
          <SlideUp delay={0.1} className="space-y-7">
            <div className="inline-flex items-center gap-3 rounded-full border border-border bg-surface/90 px-4 py-1.5 text-sm text-muted shadow-sm">
              <span className="inline-flex items-center rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand">
                Hestia Estate
              </span>
              <span data-i18n="hero.badge">Mediterranean-inspired luxury real estate</span>
            </div>

            <div className="space-y-4">
              <h1 className="font-heading text-5xl leading-tight text-foreground sm:text-6xl" data-i18n="hero.title">
                Where home begins.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-muted" data-i18n="hero.subtitle">
                Elegant homes, trusted guidance, and refined property opportunities tailored to your lifestyle and
                future.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/properties"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md"
                data-i18n="actions.exploreProperties"
              >
                Explore Properties
              </Link>
              <Link
                href="/properties"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-surface px-6 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md"
                data-i18n="actions.viewAllProperties"
              >
                View all properties
              </Link>
            </div>
          </SlideUp>

          <FadeIn delay={0.2} duration={0.8} className="relative">
            <div className="overflow-hidden rounded-[2rem] border border-border/80 bg-surface shadow-xl shadow-foreground/10">
              {/* Hero image placeholder:
                  Replace this file with your final premium hero photo at /public/images/hestia/hero-hestia-home.png */}
              <Image
                src="/images/hestia/hero-hestia-home.jpg"
                alt="Hestia Estate hero lifestyle"
                width={1600}
                height={1100}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 94vw, (max-width: 1536px) 46vw, 700px"
                quality={54}
                fetchPriority="high"
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <div className="absolute right-6 top-6 overflow-hidden rounded-2xl border border-border bg-surface/95 shadow-sm backdrop-blur">
              <Image
                src="/brand/logo-hestia-estate-optimized.png"
                alt="Hestia Estate emblem"
                width={72}
                height={72}
                className="h-16 w-16 object-cover"
                sizes="64px"
              />
            </div>
            <div className="absolute -bottom-6 left-6 rounded-2xl border border-border/70 bg-surface/95 px-4 py-3 shadow-lg backdrop-blur">
              <div className="font-heading text-lg text-foreground">Hestia Estate</div>
              <div className="text-sm text-muted" data-i18n="brand.whereHomeBegins">Where home begins.</div>
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16" id="featured">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SlideUp className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="featured.label">Featured Properties</p>
            <h2 className="font-heading text-4xl text-foreground" data-i18n="featured.title">Selected opportunities</h2>
            <p className="max-w-2xl text-muted">
              Browse properties first, then this section adapts and shows similar listings.
            </p>
          </SlideUp>
          <Link href="/properties" className="text-sm font-semibold text-brand transition-colors hover:text-brand-2" data-i18n="actions.viewAllProperties">
            View all properties
          </Link>
        </div>

        <SmartFeaturedProperties />
      </section>

      <section className="border-y border-border bg-surface-2/40 py-16">
        <div className="mx-auto max-w-screen-2xl px-4">
          <SlideUp className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="why.label">Why Choose Hestia Estate</p>
            <h2 className="font-heading text-4xl text-foreground" data-i18n="why.title">A calm, premium experience</h2>
          </SlideUp>
          <StaggerContainer className="mt-8 grid gap-5 md:grid-cols-3">
            {whyChooseItems.map((item) => (
              <StaggerItem key={item.title}>
                <article className="h-full rounded-3xl border border-border bg-surface p-6 shadow-sm">
                  <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                    <i className={`${item.icon} text-base`} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-heading text-2xl text-foreground" data-i18n={item.titleKey}>{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted" data-i18n={item.textKey}>{item.text}</p>
                </article>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <section className="mx-auto grid max-w-screen-2xl gap-10 px-4 py-16 lg:grid-cols-[1fr_.95fr]" id="about">
        <SlideUp className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="about.label">About Hestia Estate</p>
          <h2 className="font-heading text-4xl text-foreground" data-i18n="about.title">Refined real estate, rooted in trust</h2>
          <p className="max-w-2xl leading-8 text-muted" data-i18n="about.text">
            Hestia Estate is a refined real estate brand built on trust, warmth, and timeless living. We help clients
            discover homes and investment opportunities with clarity, confidence, and a premium level of care.
          </p>
        </SlideUp>

        <FadeIn delay={0.2} className="overflow-hidden rounded-[2rem] border border-border bg-surface shadow-lg shadow-foreground/10">
          {/* About section lifestyle image placeholder:
              Replace /public/images/hestia/lifestyle-hestia-home.png with your preferred brand atmosphere photo. */}
          <Image
            src="/images/hestia/lifestyle-hestia-home.jpg"
            alt="Warm Mediterranean-inspired living space"
            width={1500}
            height={1000}
            sizes="(max-width: 1024px) 100vw, 46vw"
            quality={58}
            className="h-full w-full object-cover"
          />
        </FadeIn>
      </section>

      <section className="border-y border-border bg-surface-2/30 py-16" id="services">
        <div className="mx-auto max-w-screen-2xl px-4">
          <SlideUp className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="services.label">Services</p>
            <h2 className="font-heading text-4xl text-foreground" data-i18n="services.title">Tailored support at every stage</h2>
          </SlideUp>
          <StaggerContainer className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <StaggerItem key={service.key}>
                <div className="rounded-2xl border border-border bg-surface px-5 py-4 text-sm font-medium text-foreground shadow-sm">
                  <i className="fa-solid fa-check mr-1 inline text-xs text-brand" aria-hidden="true" />{" "}
                  <span className="ml-2" data-i18n={service.key}>{service.label}</span>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <section className="mx-auto max-w-screen-2xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SlideUp className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand" data-i18n="testimonials.label">Trust & Testimonials</p>
            <h2 className="font-heading text-4xl text-foreground" data-i18n="testimonials.title">What clients value most</h2>
          </SlideUp>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_.9fr]">
          <StaggerContainer className="grid gap-4">
            {testimonials.map((item) => (
              <StaggerItem key={item.author}>
                <blockquote className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
                  <p className="text-base leading-8 text-foreground">&quot;<span data-i18n={item.quoteKey}>{item.quote}</span>&quot;</p>
                  <footer className="mt-4 text-sm font-semibold text-muted" data-i18n={item.authorKey}>{item.author}</footer>
                </blockquote>
              </StaggerItem>
            ))}
          </StaggerContainer>

          <FadeIn delay={0.2} className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
            {/* Testimonial atmosphere image placeholder:
                Add a dedicated visual at /public/images/hestia/testimonial-atmosphere.jpg for this block. */}
            <Image
              src="/images/hestia/lifestyle-hestia-home.jpg"
              alt="Refined Hestia Estate lifestyle atmosphere"
              width={1300}
              height={1000}
              sizes="(max-width: 1024px) 100vw, 45vw"
              quality={56}
              className="h-full w-full object-cover"
            />
          </FadeIn>
        </div>
      </section>

      <section className="border-t border-border bg-[linear-gradient(135deg,rgba(85,107,87,0.11),rgba(183,154,91,0.08),rgba(184,111,82,0.09))]">
        <div className="mx-auto flex max-w-screen-2xl flex-col gap-6 px-4 py-16 sm:flex-row sm:items-center sm:justify-between">
          <SlideUp className="space-y-2">
            <h2 className="font-heading text-4xl text-foreground" data-i18n="cta.title">Ready to begin your next chapter?</h2>
            <p className="max-w-2xl text-muted" data-i18n="cta.text">
              Share your goals with Hestia Estate and receive thoughtful, premium guidance tailored to your next move.
            </p>
          </SlideUp>
          <Link
            href="/properties"
            className="inline-flex h-12 items-center justify-center rounded-xl bg-brand px-7 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md"
            data-i18n="actions.exploreProperties"
          >
            Explore Properties
          </Link>
        </div>
      </section>
    </div>
  );
}

