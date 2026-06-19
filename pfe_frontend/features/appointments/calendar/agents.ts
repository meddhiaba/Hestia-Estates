import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { AgentSummary } from "@/lib/models";

// Returns agents list.
export async function getAgentsList(page = 1, limit = 100) {
  return apiFetchServer<ApiListSuccess<AgentSummary>>(`/agents?page=${page}&limit=${limit}`,{method: "GET"});
}