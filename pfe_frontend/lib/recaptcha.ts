const DEV_BYPASS_TOKENS = new Set(["dev-bypass", "local-dev-bypass"]);

export const DEV_BYPASS_TOKEN = "dev-bypass";

// Returns whether a flag-like value should be treated as enabled.
export function isTruthy(value: unknown) {
  if (value === true) return true;
  if (value === false) return false;
  if (value === null || value === undefined) return false;

  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "y";
}

// Returns whether a flag-like value should be treated as disabled.
export function isFalsy(value: unknown) {
  if (value === true) return false;
  if (value === false) return true;
  if (value === null || value === undefined) return false;

  const normalized = String(value).trim().toLowerCase();
  return normalized === "false" || normalized === "0" || normalized === "no" || normalized === "n";
}

// Returns whether the local reCAPTCHA dev bypass should be allowed.
export function shouldAllowRecaptchaDevBypass(
  flag: unknown = process.env.NEXT_PUBLIC_RECAPTCHA_ALLOW_DEV_BYPASS ?? process.env.RECAPTCHA_ALLOW_DEV_BYPASS,
  nodeEnv: string | undefined = process.env.NODE_ENV,
) {
  if (isTruthy(flag)) return true;
  if (isFalsy(flag)) return false;
  if (nodeEnv === "production") return false;
  return false;
}

// Returns whether the provided token is a supported local bypass token.
export function isRecaptchaDevBypassToken(token: string | null | undefined) {
  return DEV_BYPASS_TOKENS.has(String(token || "").trim().toLowerCase());
}

// Returns whether browser-side local bypass can be used on the current host.
export function canUseBrowserRecaptchaDevBypass(
  hostname: string,
  flag: unknown = process.env.NEXT_PUBLIC_RECAPTCHA_ALLOW_DEV_BYPASS,
  nodeEnv: string | undefined = process.env.NODE_ENV,
) {
  if (!shouldAllowRecaptchaDevBypass(flag, nodeEnv)) return false;
  if (nodeEnv === "production") return false;
  return hostname === "localhost" || hostname === "127.0.0.1";
}
