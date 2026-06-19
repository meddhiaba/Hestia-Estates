import "server-only";

import { getCurrentClient } from "@/features/auth/client";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import type { Property } from "@/lib/models";

// Returns favorite property ids.
export async function getFavoritePropertyIds() {
  const client = await getCurrentClient();
  if (!client) return new Set<string>();

  try {
    const response = await apiFetchServer<ApiItemSuccess<Property[]>>("/client-portal/favorites", {
      method: "GET",
    });

    // Handles ids.
    const ids = (response.data || []).map((property) => property.id).filter(Boolean);
    return new Set(ids);
  } catch {
    return new Set<string>();
  }
}
