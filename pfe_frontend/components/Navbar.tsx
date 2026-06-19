import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import BookConsultationButton from "@/features/properties/components/BookConsultationButton";
import ClientNavAuthLink from "@/components/ClientNavAuthLink";
import Icon from "@/components/Icon";
import ThemeToggle from "@/components/ThemeToggle";
import { getCurrentClient } from "@/features/auth/client";

const navItems = [
  { href: "/", key: "nav.home", fallback: "Home" },
  { href: "/properties", key: "nav.properties", fallback: "Properties" },
  { href: "/agents", key: "nav.agents", fallback: "Agents" },
  { href: "/services", key: "nav.services", fallback: "Services" },
  { href: "/ai-advisor", key: "nav.aiAdvisor", fallback: "AI Advisor" },
];

// Renders the nav link component.
function NavLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-brand/10 hover:text-brand"
    >
      {children}
    </Link>
  );
}

// Renders the navbar component.
export default async function Navbar() {
  const client = await getCurrentClient();
  const initialAuthState = client ? "client" : "guest";

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-sm">
            <Image
              src="/brand/logo-hestia-estate-optimized.png"
              alt="Hestia Estate logo"
              width={52}
              height={52}
              className="h-12 w-12 object-cover"
              priority
            />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-foreground">Hestia Estate</span>
            <span className="block text-xs text-muted" data-i18n="brand.whereHomeBegins">Where home begins.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => (
            <NavLink key={item.href} href={item.href}>
              <span data-i18n={item.key}>{item.fallback}</span>
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ClientNavAuthLink initialAuthState={initialAuthState} />
          <ThemeToggle />
          <BookConsultationButton />
        </div>

        <details className="relative md:hidden">
          <summary className="list-none rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium shadow-sm transition hover:bg-surface-2">
            <span className="inline-flex items-center gap-2">
              <Icon name="menu" className="size-4" />
              <span data-i18n="nav.menu">Menu</span>
            </span>
          </summary>
          <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-surface p-2 shadow-lg">
            <div className="grid gap-1" aria-label="Mobile menu">
              <div className="px-2 py-1">
                <ThemeToggle />
              </div>
              {navItems.map((item) => (
                <NavLink key={item.href} href={item.href}>
                  <span data-i18n={item.key}>{item.fallback}</span>
                </NavLink>
              ))}
              <div className="my-2 border-t border-border" />
              <ClientNavAuthLink mobile initialAuthState={initialAuthState} />
              <div className="my-2 border-t border-border" />
              <BookConsultationButton mobile />
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}


