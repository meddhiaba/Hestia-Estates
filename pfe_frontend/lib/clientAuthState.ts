"use client";

export type ClientAuthState = "unknown" | "guest" | "client";

const AUTH_CACHE_KEY = "hestia_auth_state";
const AUTH_CACHE_TTL_MS = 15 * 1000;

type CachedAuthState = {
  state?: ClientAuthState;
  at?: number;
};

// Reads the cached client auth state when it is still fresh.
export function readClientAuthStateCache(): ClientAuthState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(AUTH_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as CachedAuthState;
    if (parsed?.state !== "client" || typeof parsed.at !== "number") {
      window.sessionStorage.removeItem(AUTH_CACHE_KEY);
      return null;
    }

    if (Date.now() - parsed.at >= AUTH_CACHE_TTL_MS) {
      window.sessionStorage.removeItem(AUTH_CACHE_KEY);
      return null;
    }

    return "client";
  } catch {
    return null;
  }
}

// Stores the client auth state after a confirmed login.
export function writeClientAuthStateCache(state: Extract<ClientAuthState, "client" | "guest">) {
  if (typeof window === "undefined") return;

  try {
    if (state === "client") {
      window.sessionStorage.setItem(
        AUTH_CACHE_KEY,
        JSON.stringify({
          state,
          at: Date.now(),
        })
      );
      return;
    }

    window.sessionStorage.removeItem(AUTH_CACHE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

// Clears any stored client auth state.
export function clearClientAuthStateCache() {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(AUTH_CACHE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
