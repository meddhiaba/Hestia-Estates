import { ApiError, type FieldError } from "@/lib/api/types";

export type DisplayError = {
  message: string;
  details: string[];
};

type DisplayOptions = {
  context?: string;
};

// Formats field error.
function formatFieldError(item: FieldError) {
  const where = String(item.where || "").trim();
  if (where) {
    return `${where}: ${item.message}`;
  }

  const location = String(item.location || "").trim();
  const field = String(item.field || "").trim();
  if (location && field) {
    return `${location}.${field}: ${item.message}`;
  }
  if (field) {
    return `${field}: ${item.message}`;
  }

  return item.message;
}

// Handles extract status code.
function extractStatusCode(error: unknown): number | null {
  if (error instanceof ApiError) return error.status;
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  // Handles status.
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

// Handles message from error.
function messageFromError(error: unknown) {
  if (error instanceof ApiError) return String(error.message || "");
  if (error instanceof Error) return String(error.message || "");
  return "";
}

// Handles to friendly message.
function toFriendlyMessage(error: unknown, fallbackMessage: string) {
  const status = extractStatusCode(error);
  const raw = messageFromError(error).toLowerCase();
  const apiMessage = messageFromError(error);

  const hasSpecificApiMessage = error instanceof ApiError && apiMessage && apiMessage.toLowerCase() !== "unauthorized" && apiMessage.toLowerCase() !== "conflict" && apiMessage.toLowerCase() !== "bad request" && apiMessage.toLowerCase() !== "internal server error";

  if (status === 401 || raw.includes("unauthorized") || raw.includes("login")) {
    if (hasSpecificApiMessage) return apiMessage;
    return "Please sign in and try again.";
  }
  if (status === 403 || raw.includes("forbidden")) {
    if (hasSpecificApiMessage) return apiMessage;
    return "You do not have permission to do this action.";
  }
  if (status === 404) {
    if (hasSpecificApiMessage) return apiMessage;
    return "We could not find the requested item.";
  }
  if (status === 409 || raw.includes("conflict") || raw.includes("already")) {
    if (hasSpecificApiMessage) return apiMessage;
    return "This action conflicts with existing data. Please refresh and try again.";
  }
  if (status === 429 || raw.includes("too many")) {
    if (hasSpecificApiMessage) return apiMessage;
    return "Too many attempts right now. Please wait a moment and try again.";
  }
  if (status === 400 || status === 422 || raw.includes("validation") || raw.includes("invalid")) {
    if (hasSpecificApiMessage) return apiMessage;
    return fallbackMessage;
  }
  if ((typeof status === "number" && status >= 500) || raw.includes("internal server error")) {
    return "Our service is temporarily unavailable. Please try again shortly.";
  }
  if (raw.includes("network") || raw.includes("fetch") || raw.includes("failed to fetch")) {
    return "We could not reach the server. Please check your connection and try again.";
  }

  return hasSpecificApiMessage ? apiMessage : fallbackMessage;
}

// Handles log technical error.
export function logTechnicalError(context: string, error: unknown, extra?: unknown) {
  if (extra === undefined) {
    console.error(`[${context}]`, error);
    return;
  }
  console.error(`[${context}]`, { error, extra });
}

// Handles to display error.
export function toDisplayError(error: unknown, fallbackMessage: string, options?: DisplayOptions): DisplayError {
  if (options?.context) {
    logTechnicalError(options.context, error);
  }

  if (error instanceof ApiError) {
    const details =
      error.status === 400 || error.status === 422
        ? Array.isArray(error.errors)
          ? error.errors.map(formatFieldError).filter(Boolean)
          : []
        : [];
    return {
      message: toFriendlyMessage(error, fallbackMessage),
      details,
    };
  }

  if (error instanceof Error) {
    return {
      message: toFriendlyMessage(error, fallbackMessage),
      details: [],
    };
  }

  return {
    message: fallbackMessage,
    details: [],
  };
}
