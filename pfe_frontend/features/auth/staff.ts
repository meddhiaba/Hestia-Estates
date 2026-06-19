import { cache } from "react";
import { redirect } from "next/navigation";

import { apiFetchServer } from "@/lib/api/server";

export type StaffRole = "ADMIN" | "AGENT";

export type StaffUser = {
  id: string;
  role: StaffRole;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  profile_photo_url?: string | null;
  timezone?: string | null;
};

type StaffProfile = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  profile_photo_url?: string | null;
  status?: string;
  timezone?: string | null;
  google_calendar_id?: string | null;
  last_login?: string | null;
};

type StaffMeApiData = {
  role: StaffRole;
  admin: StaffProfile | null;
  agent: StaffProfile | null;
};

type StaffMeResponse = {
  success: boolean;
  data: StaffMeApiData | null;
};

// Builds staff login redirect.
function buildStaffLoginRedirect(nextPath: string) {
  return `/auth/staff-login?next=${encodeURIComponent(nextPath)}`;
}

export const getCurrentStaff = cache(async (): Promise<StaffUser | null> => {
  try {
    const response = await apiFetchServer<StaffMeResponse>("/staff/auth/me", {method: "GET"});

    if (!response?.success || !response.data) {
      return null;
    }

    const { role, admin, agent } = response.data;
    const profile = role === "ADMIN" ? admin : agent;

    if (!profile) {
      return null;
    }

    return {
      id: profile.id,
      role,
      first_name: profile.first_name,
      last_name: profile.last_name,
      email: profile.email,
      phone: profile.phone || null,
      profile_photo_url: profile.profile_photo_url || null,
      timezone: profile.timezone || null,
    };
  } 
  catch {
    return null;
  }
});

// Handles require staff.
export async function requireStaff(nextPath = "/dashboard"): Promise<StaffUser> {
  const staff = await getCurrentStaff();

  if (!staff) {
    redirect(buildStaffLoginRedirect(nextPath));
  }

  return staff;
}

// Handles require admin.
export async function requireAdmin(nextPath = "/dashboard"): Promise<StaffUser> {
  const staff = await requireStaff(nextPath);

  if (staff.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return staff;
}
