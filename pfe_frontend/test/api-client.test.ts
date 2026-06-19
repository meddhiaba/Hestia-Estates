import { afterEach, describe, expect, it } from "vitest";

import { resolveClientBaseUrl } from "@/lib/api/base-url";

function setMockWindow(origin: string) {
  Object.defineProperty(globalThis, "window", {
    value: {
      location: {
        origin,
      },
    },
    configurable: true,
  });
}

describe("resolveClientBaseUrl", () => {
  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: undefined,
      configurable: true,
    });
    delete process.env.NEXT_PUBLIC_API_ALLOW_CROSS_ORIGIN_BROWSER;
  });

  it("keeps relative API bases untouched", () => {
    expect(resolveClientBaseUrl("/api")).toBe("/api");
  });

  it("prefers same-origin proxy for cross-origin browser bases", () => {
    setMockWindow("https://hestia-estate.vercel.app");

    expect(resolveClientBaseUrl("https://vps.example.com/api")).toBe("/api");
  });

  it("allows cross-origin browser bases only when explicitly enabled", () => {
    setMockWindow("https://hestia-estate.vercel.app");
    process.env.NEXT_PUBLIC_API_ALLOW_CROSS_ORIGIN_BROWSER = "true";

    expect(resolveClientBaseUrl("https://vps.example.com/api")).toBe("https://vps.example.com/api");
  });

  it("keeps absolute bases when they match the current origin", () => {
    setMockWindow("https://hestia-estate.vercel.app");

    expect(resolveClientBaseUrl("https://hestia-estate.vercel.app/api")).toBe(
      "https://hestia-estate.vercel.app/api",
    );
  });
});
