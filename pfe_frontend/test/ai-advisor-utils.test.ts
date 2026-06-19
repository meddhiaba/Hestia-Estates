import { describe, expect, it } from "vitest";

import {
  buildPropertyUrl,
  deserializeAdvisorSession,
  normalizeRecommendationItems,
  resolveHelpDeskTab,
  serializeAdvisorSession,
} from "@/features/help-desk/aiAdvisor";

describe("ai advisor utils", () => {
  it("resolves help desk tabs safely", () => {
    expect(resolveHelpDeskTab("ai")).toBe("ai");
    expect(resolveHelpDeskTab("support")).toBe("support");
    expect(resolveHelpDeskTab("unknown")).toBe("support");
    expect(resolveHelpDeskTab(null)).toBe("support");
  });

  it("serializes and deserializes session memory", () => {
    const serialized = serializeAdvisorSession({
      sessionId: "session_123",
      messages: [
        {
          id: "m1",
          role: "user",
          content: "Need rent in Tunis",
          createdAt: 123,
        },
      ],
    });

    const parsed = deserializeAdvisorSession(serialized);
    expect(parsed).not.toBeNull();
    expect(parsed?.sessionId).toBe("session_123");
    expect(parsed?.messages).toHaveLength(1);
    expect(parsed?.messages[0].content).toBe("Need rent in Tunis");
  });

  it("normalizes recommendation links to property pages", () => {
    const items = normalizeRecommendationItems([
      {
        property_id: "abc",
        title: "A",
        price: "1000.00",
        url: "https://external.example/property/abc",
        match_score: 10,
        why: "Good fit",
      },
      {
        property_id: "def",
        title: "B",
        price: "900.00",
        url: "/properties/def",
        match_score: 9,
        why: "Budget fit",
      },
    ]);

    expect(items).toHaveLength(2);
    expect(items[0].url).toBe(buildPropertyUrl("abc"));
    expect(items[1].url).toBe("/properties/def");
  });
});
