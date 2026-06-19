"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";

import {
  applyCookieConsentToDocument,
  buildCookieConsentRecord,
  defaultCookiePreferences,
  persistCookieConsent,
  readCookieConsent,
  type CookieConsentPreferences,
  type CookieConsentRecord,
} from "@/lib/cookies/consent";

type CookieToggleProps = {
  title: string;
  description: string;
  enabled: boolean;
  disabled?: boolean;
  onToggle?: () => void;
};

// Renders the cookie toggle component.
function CookieToggle({ title, description, enabled, disabled = false, onToggle }: CookieToggleProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
          <p className="mt-1 text-xs leading-6 text-muted">{description}</p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          disabled={disabled}
          onClick={onToggle}
          className={`relative mt-0.5 inline-flex h-6 w-11 items-center rounded-full border transition ${
            enabled
              ? "border-brand bg-brand"
              : "border-border bg-surface-2"
          } ${disabled ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
        >
          <span
            className={`inline-block size-4 rounded-full bg-white shadow transition ${
              enabled ? "translate-x-5" : "translate-x-1"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

// Renders the cookie consent manager component.
export default function CookieConsentManager() {
  const [isMounted, setIsMounted] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedConsent, setSavedConsent] = useState<CookieConsentRecord | null>(null);
  const [draft, setDraft] = useState<CookieConsentPreferences>(defaultCookiePreferences);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const consent = readCookieConsent();
    setSavedConsent(consent);
    applyCookieConsentToDocument(consent);

    if (consent) {
      setDraft(consent.preferences);
      setBannerOpen(false);
    } else {
      setDraft(defaultCookiePreferences);
      setBannerOpen(true);
    }

    setIsMounted(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    // Handles open handler.
    const openHandler = () => {
      const current = readCookieConsent();
      setSavedConsent(current);
      setDraft(current?.preferences || defaultCookiePreferences);
      setBannerOpen(false);
      setModalOpen(true);
    };

    window.addEventListener("hestia:open-cookie-settings", openHandler);
    return () => {
      window.removeEventListener("hestia:open-cookie-settings", openHandler);
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;

    // Handles on key down.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModalOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  if (!isMounted) return null;

  // Saves preferences.
  const savePreferences = (
    source: "banner_accept_all" | "banner_reject_optional" | "banner_customize_save" | "settings_update",
    prefs: CookieConsentPreferences
  ) => {
    const record = buildCookieConsentRecord(prefs, source, savedConsent);
    persistCookieConsent(record);
    setSavedConsent(record);
    setDraft(record.preferences);
    setBannerOpen(false);
    setModalOpen(false);
  };

  // Handles accept all.
  const acceptAll = () =>
    savePreferences("banner_accept_all", {
      necessary: true,
      analytics: true,
      marketing: true,
      preferences: true,
    });

  // Handles reject optional.
  const rejectOptional = () =>
    savePreferences("banner_reject_optional", {
      necessary: true,
      analytics: false,
      marketing: false,
      preferences: false,
    });

  // Handles toggle.
  const toggle = (key: "analytics" | "marketing" | "preferences") => {
    setDraft((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <>
      {bannerOpen ? (
        <section className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-4 shadow-2xl md:bottom-5 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/90">
                <Icon name="cookie" className="size-3 text-brand" />
                Cookie Preferences
              </p>
              <h3 className="mt-3 text-lg font-semibold text-foreground">We respect your privacy</h3>
              <p className="mt-1 text-sm leading-7 text-muted">
                We use essential cookies to keep the platform secure and functional. You can accept all cookies or
                customize analytics, marketing, and preference cookies.
              </p>
              <p className="mt-1 text-xs text-muted">
                Learn more in our{" "}
                <Link href="/privacy-policy" className="font-medium text-brand hover:text-brand-2">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <div className="grid w-full gap-2 sm:w-auto sm:min-w-56">
              <button
                type="button"
                onClick={acceptAll}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
              >
                Accept all
              </button>
              <button
                type="button"
                onClick={rejectOptional}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-2"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-2"
              >
                Customize
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-[90] grid place-items-center bg-foreground/35 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Cookie preferences"
          onClick={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-foreground">Cookie settings</h3>
                <p className="mt-1 text-sm leading-7 text-muted">
                  Manage your cookie preferences. Essential cookies stay enabled for security and core functionality.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition hover:bg-surface-2 hover:text-foreground"
                aria-label="Close cookie settings"
              >
                <Icon name="x" className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3">
              <CookieToggle
                title="Essential cookies (always active)"
                description="Required for authentication, security, and core site functions."
                enabled
                disabled
              />

              <CookieToggle
                title="Analytics cookies"
                description="Help us understand usage patterns to improve performance and user experience."
                enabled={draft.analytics}
                onToggle={() => toggle("analytics")}
              />

              <CookieToggle
                title="Preference cookies"
                description="Remember UI and personalization preferences across sessions."
                enabled={draft.preferences}
                onToggle={() => toggle("preferences")}
              />

              <CookieToggle
                title="Marketing cookies"
                description="Allow campaign measurement and relevant promotions."
                enabled={draft.marketing}
                onToggle={() => toggle("marketing")}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={rejectOptional}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-2"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-surface-2"
              >
                Accept all
              </button>
              <button
                type="button"
                onClick={() =>
                  savePreferences(
                    bannerOpen ? "banner_customize_save" : "settings_update",
                    draft
                  )
                }
                className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
              >
                Save preferences
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
