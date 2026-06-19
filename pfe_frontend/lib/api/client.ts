import { ApiError, type ApiFailure } from "@/lib/api/types";
import { resolveClientBaseUrl } from "@/lib/api/base-url";

// Handles join url.
function joinUrl(base: string, path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

// Parses json safe.
async function parseJsonSafe(res: Response) {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

export async function apiFetchClient<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const url = joinUrl(resolveClientBaseUrl(), path);
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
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
    const payload = json as { success: boolean; message?: string };
    if (payload.success === false) {
      const fail = json as ApiFailure;
      throw new ApiError(fail.message || "API error", fail.status || 500, fail.errors, fail.where, fail.error_code);
    }
  }

  return json as T;
}
