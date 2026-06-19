function normalizeBaseUrl(base: string) {
  return base.replace(/\/+$/, "");
}

function isAbsoluteHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function shouldAllowCrossOriginBrowserApiBase(flag = process.env.NEXT_PUBLIC_API_ALLOW_CROSS_ORIGIN_BROWSER) {
  const value = String(flag || "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}

// Returns the browser-safe API base URL.
export function resolveClientBaseUrl(configuredBase = process.env.NEXT_PUBLIC_API_URL) {
  const base = String(configuredBase || "").trim();
  if (!base) return "/api";
  if (base.startsWith("/")) return normalizeBaseUrl(base);

  if (typeof window === "undefined") {
    return normalizeBaseUrl(base);
  }

  try {
    const configuredUrl = new URL(base, window.location.origin);

    if (configuredUrl.origin === window.location.origin) {
      return normalizeBaseUrl(configuredUrl.href);
    }
  } catch {
    return "/api";
  }

  if (!shouldAllowCrossOriginBrowserApiBase()) {
    return "/api";
  }

  return normalizeBaseUrl(base);
}

type ServerBaseUrlEnv = {
  API_URL?: string;
  NEXT_PUBLIC_API_URL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  VERCEL_URL?: string;
};

// Returns the server-safe API base URL.
export function resolveServerBaseUrl(env: ServerBaseUrlEnv = process.env as ServerBaseUrlEnv) {
  const apiUrl = String(env.API_URL || "").trim();
  if (isAbsoluteHttpUrl(apiUrl)) {
    return normalizeBaseUrl(apiUrl);
  }

  const publicApiUrl = String(env.NEXT_PUBLIC_API_URL || "").trim();
  if (isAbsoluteHttpUrl(publicApiUrl)) {
    return normalizeBaseUrl(publicApiUrl);
  }

  const relativeApiBase = publicApiUrl.startsWith("/") ? normalizeBaseUrl(publicApiUrl) : "/api";

  const publicSiteUrl = String(env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (isAbsoluteHttpUrl(publicSiteUrl)) {
    return `${normalizeBaseUrl(publicSiteUrl)}${relativeApiBase}`;
  }

  const vercelUrl = String(env.VERCEL_URL || "").trim();
  if (vercelUrl) {
    const protocolPrefixed = /^https?:\/\//i.test(vercelUrl) ? vercelUrl : `https://${vercelUrl}`;
    if (isAbsoluteHttpUrl(protocolPrefixed)) {
      return `${normalizeBaseUrl(protocolPrefixed)}${relativeApiBase}`;
    }
  }

  return "http://localhost:3001/api";
}
