import { describe, expect, it } from "vitest";

import { resolveServerBaseUrl } from "@/lib/api/base-url";

describe("resolveServerBaseUrl", () => {
  it("prefers an absolute API_URL when present", () => {
    expect(
      resolveServerBaseUrl({
        API_URL: "https://13.140.140.170/api",
        NEXT_PUBLIC_API_URL: "/api",
      }),
    ).toBe("https://13.140.140.170/api");
  });

  it("builds an absolute same-origin URL from NEXT_PUBLIC_SITE_URL and relative /api", () => {
    expect(
      resolveServerBaseUrl({
        NEXT_PUBLIC_API_URL: "/api",
        NEXT_PUBLIC_SITE_URL: "https://hestia-estate.vercel.app",
      }),
    ).toBe("https://hestia-estate.vercel.app/api");
  });

  it("uses VERCEL_URL when only a relative public API base exists", () => {
    expect(
      resolveServerBaseUrl({
        NEXT_PUBLIC_API_URL: "/api",
        VERCEL_URL: "hestia-estate.vercel.app",
      }),
    ).toBe("https://hestia-estate.vercel.app/api");
  });

  it("falls back to localhost when no usable deployment URL exists", () => {
    expect(resolveServerBaseUrl({ NEXT_PUBLIC_API_URL: "/api" })).toBe("http://localhost:3001/api");
  });
});
