export const COOKIE_CONSENT_NAME = "hestia_cookie_consent";
export const COOKIE_CONSENT_STORAGE_KEY = "hestia_cookie_consent";
export const COOKIE_CONSENT_VERSION = 1;
export const COOKIE_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days

export type CookieConsentPreferences = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
};

export type CookieConsentSource =
  | "banner_accept_all"
  | "banner_reject_optional"
  | "banner_customize_save"
  | "settings_update";

export type CookieConsentRecord = {
  version: number;
  consentedAt: string;
  updatedAt: string;
  source: CookieConsentSource;
  preferences: CookieConsentPreferences;
};

export const defaultCookiePreferences: CookieConsentPreferences = {
  necessary: true,
  analytics: false,
  marketing: false,
  preferences: false,
};

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

// Reads cookie.
function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;

  const encodedName = `${encodeURIComponent(name)}=`;
  const entries = document.cookie.split(";").map((entry) => entry.trim());
  const matched = entries.find((entry) => entry.startsWith(encodedName));
  if (!matched) return null;
  return decodeURIComponent(matched.slice(encodedName.length));
}

// Normalizes preferences.
function normalizePreferences(input: Partial<CookieConsentPreferences> | undefined): CookieConsentPreferences {
  return {
    necessary: true,
    analytics: Boolean(input?.analytics),
    marketing: Boolean(input?.marketing),
    preferences: Boolean(input?.preferences),
  };
}

// Normalizes record.
function normalizeRecord(input: Partial<CookieConsentRecord> | null): CookieConsentRecord | null {
  if (!input || typeof input !== "object") return null;
  const consentedAt = typeof input.consentedAt === "string" ? input.consentedAt : new Date().toISOString();
  const updatedAt = typeof input.updatedAt === "string" ? input.updatedAt : consentedAt;
  // Handles source.
  const source = (input.source || "settings_update") as CookieConsentSource;

  return {
    version: Number(input.version) || COOKIE_CONSENT_VERSION,
    consentedAt,
    updatedAt,
    source,
    preferences: normalizePreferences(input.preferences),
  };
}

// Reads cookie consent.
export function readCookieConsent(): CookieConsentRecord | null {
  if (typeof window === "undefined") return null;

  const fromCookie = safeJsonParse<CookieConsentRecord>(readCookie(COOKIE_CONSENT_NAME));
  const normalizedCookie = normalizeRecord(fromCookie);
  if (normalizedCookie) return normalizedCookie;

  const fromStorage = safeJsonParse<CookieConsentRecord>(localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY));
  return normalizeRecord(fromStorage);
}

// Applies cookie consent to document.
export function applyCookieConsentToDocument(consent: CookieConsentRecord | null) {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  if (!consent) {
    delete root.dataset.cookieConsent;
    delete root.dataset.cookieAnalytics;
    delete root.dataset.cookieMarketing;
    delete root.dataset.cookiePreferences;
    return;
  }

  root.dataset.cookieConsent = "granted";
  root.dataset.cookieAnalytics = String(consent.preferences.analytics);
  root.dataset.cookieMarketing = String(consent.preferences.marketing);
  root.dataset.cookiePreferences = String(consent.preferences.preferences);
}

// Builds cookie consent record.
export function buildCookieConsentRecord(
  preferences: Partial<CookieConsentPreferences>,
  source: CookieConsentSource,
  existing?: CookieConsentRecord | null
): CookieConsentRecord {
  const now = new Date().toISOString();
  return {
    version: COOKIE_CONSENT_VERSION,
    consentedAt: existing?.consentedAt || now,
    updatedAt: now,
    source,
    preferences: normalizePreferences(preferences),
  };
}

// Persists cookie consent.
export function persistCookieConsent(record: CookieConsentRecord) {
  if (typeof window === "undefined") return;

  const payload = JSON.stringify(record);
  const cookie = [
    `${encodeURIComponent(COOKIE_CONSENT_NAME)}=${encodeURIComponent(payload)}`,
    `Max-Age=${COOKIE_CONSENT_MAX_AGE_SECONDS}`,
    "Path=/",
    "SameSite=Lax",
  ].join("; ");

  document.cookie = cookie;
  localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, payload);
  applyCookieConsentToDocument(record);

  window.dispatchEvent(
    new CustomEvent("hestia:cookie-consent-updated", {
      detail: record,
    })
  );
}
