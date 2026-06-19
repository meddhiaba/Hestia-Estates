import Image from "next/image";
import Link from "next/link";

import Icon from "@/components/Icon";
import OpenCookieSettingsButton from "@/components/cookies/OpenCookieSettingsButton";
import { composeEmailHref } from "@/lib/email";

// Renders the footer component.
export default function Footer() {
  const legalLinks = [
    { label: "About Us", href: "/about" },
    { label: "Contact Us", href: "/contact" },
    { label: "Terms", href: "/terms" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Help Desk", href: "/help-desk" },
  ];

  return (
    <footer className="border-t border-border bg-[radial-gradient(ellipse_at_top,rgba(85,107,87,0.13),transparent_60%)]">
      <div className="mx-auto max-w-screen-2xl px-4 py-14">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_.95fr_.9fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <Image
                  src="/brand/logo-hestia-estate-optimized.png"
                  alt="Hestia Estate logo"
                  width={58}
                  height={58}
                  className="h-14 w-14 object-cover"
                />
              </div>
              <div>
                <div className="font-semibold text-foreground">Hestia Estate</div>
                <div className="text-xs text-muted">Where home begins.</div>
              </div>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted">
              Premium real estate guidance for sale and rental opportunities, with transparency, trust, and thoughtful
              client support at every step.
            </p>
            <div className="flex items-center gap-3 text-muted">
              <a href="https://instagram.com" aria-label="Instagram" className="transition-colors hover:text-brand">
                <Icon name="instagram" className="size-4" />
              </a>
              <a href="https://facebook.com" aria-label="Facebook" className="transition-colors hover:text-brand">
                <Icon name="facebook" className="size-4" />
              </a>
              <a href="https://linkedin.com" aria-label="LinkedIn" className="transition-colors hover:text-brand">
                <Icon name="linkedin" className="size-4" />
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface/90 p-5 shadow-sm">
            <div className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">Company</div>
            <ul className="mt-4 grid gap-2 text-sm text-muted">
              {legalLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="inline-flex items-center gap-2 transition-colors hover:text-brand">
                    <Icon name="chevron-right" className="size-3 text-brand" />
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <OpenCookieSettingsButton className="inline-flex items-center gap-2 transition-colors hover:text-brand">
                  <Icon name="cookie" className="size-3 text-brand" />
                  Cookie Settings
                </OpenCookieSettingsButton>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-surface/90 p-5 shadow-sm">
            <div className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">Contact</div>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li className="flex items-center gap-2">
                <Icon name="phone" className="size-4 text-brand" />
                <span>+216 XX XXX XXX</span>
              </li>
              <li className="flex items-center gap-2">
                <Icon name="mail" className="size-4 text-brand" />
                <a
                  href={composeEmailHref({
                    to: "contact.hestiaestates@gmail.com",
                    subject: "New message from website visitor",
                    body: "Hello Hestia team,\n\nI need assistance with:\n",
                    preferGmail: true,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all hover:underline"
                >
                  contact.hestiaestates@gmail.com
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Icon name="location" className="size-4 text-brand" />
                <span>Tunis, Tunisia</span>
              </li>
            </ul>
            <Link
              href="/help-desk"
              className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
            >
              Open Help Desk
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-border py-6">
        <div className="mx-auto flex max-w-screen-2xl flex-col gap-2 px-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>(c) {new Date().getFullYear()} Hestia Estate. All rights reserved.</span>
          <span>Elegant homes. Trusted guidance.</span>
        </div>
      </div>
    </footer>
  );
}

