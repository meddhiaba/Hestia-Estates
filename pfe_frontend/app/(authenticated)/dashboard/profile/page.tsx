import { redirect } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";
import { ClientProfileSettings } from "@/features/dashboard";
import { AgentProfileSettings } from "@/features/dashboard";

// Renders the dashboard profile page component.
export default async function DashboardProfilePage() {
  const user = await requireDashboardUser("/dashboard/profile");

  if (user.kind === "CLIENT") {
    return (
      <ClientProfileSettings
        initialProfile={{
          first_name: user.client.first_name || "",
          last_name: user.client.last_name || "",
          email: user.client.email || "",
          phone: user.client.phone || "",
          profile_photo_url: user.client.profile_photo_url || null,
        }}
      />
    );
  }

  if (user.staff.role === "AGENT") {
    return (
      <AgentProfileSettings
        initialProfile={{
          first_name: user.staff.first_name || "",
          last_name: user.staff.last_name || "",
          email: user.staff.email || "",
          phone: user.staff.phone || "",
          timezone: user.staff.timezone || "",
          profile_photo_url: user.staff.profile_photo_url || null,
        }}
      />
    );
  }

  redirect("/dashboard");
}
