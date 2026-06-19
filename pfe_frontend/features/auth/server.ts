//delete later, will be replaced by auth/client.ts and auth/staff.ts
//reason: added uses only 1 role client and now we have 2 roles client and staff
import "server-only";

import { redirect } from "next/navigation";

import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import type { Client } from "@/lib/models";

// Returns current client.
export async function getCurrentClient() {
  try {
    const res = await apiFetchServer<ApiItemSuccess<Client>>("/auth/me");
    if (res.success) return res.data;
    return null;
  } catch {
    return null;
  }
}

// Handles require client.
export async function requireClient() {
  const me = await getCurrentClient();
  if (!me) {
    redirect("/auth/login?next=/account");
  }
  return me;
}

