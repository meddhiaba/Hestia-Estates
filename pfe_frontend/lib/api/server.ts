import "server-only";

import { cookies } from "next/headers";

import { ApiError, type ApiFailure } from "@/lib/api/types";
import { resolveServerBaseUrl } from "@/lib/api/base-url";

// Handles join url.
function joinUrl(base: string, path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

type ApiFetchAuthContext = "any" | "staff" | "client";

type ApiFetchServerInit = RequestInit & {
  authContext?: ApiFetchAuthContext;
};

// Parses json safe.
async function parseJsonSafe(res: Response) {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

// Returns allowed cookie names.
function getAllowedCookieNames(authContext: ApiFetchAuthContext) {
  if (authContext === "any") return null;
  const clientCookieName = process.env.AUTH_COOKIE_NAME || "access_token";
  const staffCookieName = process.env.STAFF_COOKIE_NAME || "staff_token";
  return authContext === "staff" ? new Set([staffCookieName]) : new Set([clientCookieName]);
}

// Returns cookie header from next.
async function getCookieHeaderFromNext(authContext: ApiFetchAuthContext) {
  const store = await cookies();
  const allowedNames = getAllowedCookieNames(authContext);
  return store
    .getAll()
    .filter((c) => (allowedNames ? allowedNames.has(c.name) : true))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

export async function apiFetchServer<T>(path: string, init?: ApiFetchServerInit): Promise<T> {
  const { authContext = "any", ...requestInit } = init ?? {};
  const url = joinUrl(resolveServerBaseUrl(), path);
  const cookieHeader = await getCookieHeaderFromNext(authContext);

  const res = await fetch(url, {
    ...requestInit,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(requestInit.body ? { "Content-Type": "application/json" } : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(requestInit.headers ?? {}),
    },
  });

  const json = await parseJsonSafe(res);

  if (!res.ok) {
    const payload = json as ApiFailure | null;
    throw new ApiError(
      payload?.message || `API error (${res.status})`,
      payload?.status || res.status,
      payload?.errors,
      payload?.where,
      payload?.error_code,
    );
  }

  if (json && typeof json === "object" && "success" in json) {
    const payload = json as { success: boolean };
    if (payload.success === false) {
      const fail = json as ApiFailure;
      throw new ApiError(fail.message || "API error", fail.status || 500, fail.errors, fail.where, fail.error_code);
    }
  }

  return json as T;
}
