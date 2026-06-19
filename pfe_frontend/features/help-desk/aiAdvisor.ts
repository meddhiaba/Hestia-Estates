export type HelpDeskTab = "support" | "ai";

export type AdvisorRole = "user" | "assistant";

export type AdvisorRecommendationItem = {
  property_id: string;
  title: string;
  price: string | number;
  url: string;
  match_score: number;
  why: string;
  address?: string | null;
  transaction_type?: "SALE" | "RENT";
  type?: "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | "COMMERCIAL";
  gouvernorats?: string | null;
};

export type AdvisorMessage = {
  id: string;
  role: AdvisorRole;
  content: string;
  createdAt: number;
  items?: AdvisorRecommendationItem[];
};

export type AdvisorSessionState = {
  sessionId: string;
  messages: AdvisorMessage[];
};

type AdvisorApiClarification = {
  mode: "clarification";
  question: string;
  missing_fields: string[];
  detected_profile: Record<string, unknown>;
};

type AdvisorApiRecommendations = {
  mode: "recommendations";
  reply: string;
  filters_used: Record<string, unknown>;
  items: AdvisorRecommendationItem[];
};

export type AdvisorApiPayload = AdvisorApiClarification | AdvisorApiRecommendations;

export type AdvisorApiResponse = {
  success: boolean;
  data: AdvisorApiPayload;
};

export const ADVISOR_SESSION_STORAGE_KEY = "hestia.aiPropertyAdvisor.v1";

// Resolves help desk tab.
export function resolveHelpDeskTab(value: string | null | undefined): HelpDeskTab {
  return value === "ai" ? "ai" : "support";
}

// Normalizes advisor role.
export function normalizeAdvisorRole(value: unknown): AdvisorRole {
  return value === "assistant" ? "assistant" : "user";
}

// Builds property url.
export function buildPropertyUrl(propertyId: string, url?: string | null) {
  const safeId = String(propertyId || "").trim();
  const safeUrl = String(url || "").trim();
  if (safeUrl.startsWith("/properties/")) return safeUrl;
  return `/properties/${safeId}`;
}

// Normalizes recommendation items.
export function normalizeRecommendationItems(rawItems: unknown): AdvisorRecommendationItem[] {
  if (!Array.isArray(rawItems)) return [];

  const normalized: AdvisorRecommendationItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const candidate = raw as Record<string, unknown>;
    const propertyId = String(candidate.property_id || "").trim();
    if (!propertyId) continue;

    const title = String(candidate.title || "").trim();
    const why = String(candidate.why || "").trim();
    const priceRaw = candidate.price;
    const matchScoreRaw = Number(candidate.match_score);

    // Defensive normalization protects UI rendering from partial or malformed backend payloads.
    normalized.push({
      property_id: propertyId,
      title: title || "Property",
      price: typeof priceRaw === "number" || typeof priceRaw === "string" ? priceRaw : "0",
      url: buildPropertyUrl(propertyId, typeof candidate.url === "string" ? candidate.url : null),
      match_score: Number.isFinite(matchScoreRaw) ? matchScoreRaw : 0,
      why: why || "Good match",
      address: typeof candidate.address === "string" ? candidate.address : null,
      transaction_type: candidate.transaction_type === "RENT" ? "RENT" : candidate.transaction_type === "SALE" ? "SALE" : undefined,
      type: typeof candidate.type === "string" ? (candidate.type as AdvisorRecommendationItem["type"]) : undefined,
      gouvernorats: typeof candidate.gouvernorats === "string" ? candidate.gouvernorats : null,
    });
  }

  return normalized.slice(0, 5);
}

// Normalizes message.
function normalizeMessage(raw: unknown): AdvisorMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const content = String(data.content || "").trim();
  if (!content) return null;

  const id = String(data.id || "").trim() || `msg_${Date.now()}`;
  const createdAt = Number(data.createdAt);
  const items = normalizeRecommendationItems(data.items);

  return {
    id,
    role: normalizeAdvisorRole(data.role),
    content,
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    ...(items.length > 0 ? { items } : {}),
  };
}

// Handles serialize advisor session.
export function serializeAdvisorSession(session: AdvisorSessionState): string {
  return JSON.stringify({
    sessionId: session.sessionId,
    messages: session.messages,
  });
}

// Handles deserialize advisor session.
export function deserializeAdvisorSession(raw: string | null | undefined): AdvisorSessionState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      sessionId?: unknown;
      messages?: unknown;
    };

    const sessionId = String(parsed.sessionId || "").trim();
    if (!sessionId) return null;

    const inputMessages = Array.isArray(parsed.messages) ? parsed.messages : [];
    const messages = inputMessages
      .map(normalizeMessage)
      .filter((entry): entry is AdvisorMessage => Boolean(entry))
      // Guardrail to prevent unbounded session growth in browser storage.
      .slice(-30);

    return { sessionId, messages };
  } catch {
    return null;
  }
}
