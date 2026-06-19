"use client";

import { useEffect, useState } from "react";
import {
  LANGUAGE_EVENT_NAME,
  LANGUAGE_STORAGE_KEY,
  ONE_YEAR_SECONDS,
  asLanguage,
  translate,
  type LanguageCode,
} from "@/lib/i18n/dictionary";
import Icon from "@/components/Icon";

type LanguageEvent = CustomEvent<LanguageCode>;
type Props = {
  showUi?: boolean;
  withScript?: boolean;
  className?: string;
};

const LANGUAGES: Array<{ code: LanguageCode; key: string; fallback: string }> = [
  { code: "en", key: "common.english", fallback: "English" },
  { code: "fr", key: "common.french", fallback: "French" },
  { code: "ar", key: "common.arabic", fallback: "Arabic" },
];

declare global {
  interface WindowEventMap {
    "site-language-change": LanguageEvent;
  }
}

// Reads cookie.
function readCookie(name: string) {
  if (typeof document === "undefined") return "";
  const target = `${name}=`;
  for (const rawPart of document.cookie.split(";")) {
    const part = rawPart.trim();
    if (part.startsWith(target)) return decodeURIComponent(part.slice(target.length));
  }
  return "";
}

// Returns saved language.
function getSavedLanguage(): LanguageCode {
  if (typeof window === "undefined") return "en";

  try {
    const stored = asLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
    if (stored) return stored;
  } catch {}

  const fromCookie = asLanguage(readCookie(LANGUAGE_STORAGE_KEY));
  if (fromCookie) return fromCookie;

  return "en";
}

// Applies document language.
function applyDocumentLanguage(lang: LanguageCode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
}

// Persists language.
function persistLanguage(lang: LanguageCode) {
  if (typeof document === "undefined") return;

  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {}

  document.cookie = `${LANGUAGE_STORAGE_KEY}=${encodeURIComponent(lang)}; path=/; max-age=${ONE_YEAR_SECONDS}`;

  const host = window.location.hostname;
  if (host.includes(".")) {
    document.cookie = `${LANGUAGE_STORAGE_KEY}=${encodeURIComponent(lang)}; path=/; domain=.${host}; max-age=${ONE_YEAR_SECONDS}`;
  }
}

// Handles emit language change.
function emitLanguageChange(lang: LanguageCode) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<LanguageCode>(LANGUAGE_EVENT_NAME, { detail: lang }));
}

// Renders the language switcher component.
export default function LanguageSwitcher({ showUi = true, withScript = false, className = "" }: Props) {
  void withScript;
  const [language, setLanguage] = useState<LanguageCode>(() => getSavedLanguage());

  useEffect(() => {
    applyDocumentLanguage(language);
    persistLanguage(language);
    emitLanguageChange(language);
  }, [language]);

  useEffect(() => {
    // Handles on language change.
    const onLanguageChange = (event: LanguageEvent) => {
      const next = asLanguage(event.detail) || "en";
      setLanguage(next);
      applyDocumentLanguage(next);
      persistLanguage(next);
    };

    window.addEventListener(LANGUAGE_EVENT_NAME, onLanguageChange);
    return () => window.removeEventListener(LANGUAGE_EVENT_NAME, onLanguageChange);
  }, []);

  return showUi ? (
    <div
      className={`flex h-11 min-w-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm text-foreground shadow-sm ${className}`.trim()}
    >
      <Icon name="language" className="size-4 text-muted" />
      <label htmlFor="language-select" className="sr-only" data-i18n="common.language">
        {translate(language, "common.language", "Language")}
      </label>
      <select
        id="language-select"
        value={language}
        onChange={(event) => setLanguage(asLanguage(event.target.value) || "en")}
        className="h-8 min-w-0 flex-1 rounded-lg bg-transparent pr-1 text-sm outline-none"
        aria-label={translate(language, "common.language", "Language")}
      >
        {LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {translate(language, item.key, item.fallback)}
          </option>
        ))}
      </select>
    </div>
  ) : null;
}
