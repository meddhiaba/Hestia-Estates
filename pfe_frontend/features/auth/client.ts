import { cache } from "react";
import { redirect } from "next/navigation";

import { apiFetchServer } from "@/lib/api/server";

export type ClientUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  telegram_id?: string | null;
  phone?: string | null;
  profile_photo_url?: string | null;
};

type ClientMeResponse = {
  success: boolean;
  data: ClientUser | null;
};

// Builds login redirect.
function buildLoginRedirect(nextPath: string) {
  return `/auth/login?next=${encodeURIComponent(nextPath)}`;
}

export const getCurrentClient = cache(async (): Promise<ClientUser | null> => {
  try {
    const response = await apiFetchServer<ClientMeResponse>("/auth/me", {method: "GET"});

    if (!response?.success || !response.data) {return null;}

    return response.data;

  } catch { return null;}
});

// Handles require client.
export async function requireClient(nextPath = "/account"): Promise<ClientUser> {
  const client = await getCurrentClient();

  if (!client) { redirect(buildLoginRedirect(nextPath));}
  
  return client;
}
