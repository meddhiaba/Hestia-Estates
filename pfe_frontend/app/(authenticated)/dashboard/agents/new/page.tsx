import { notFound } from "next/navigation";

import { requireDashboardUser } from "@/features/auth/dashboard";

import { AdminAgentCreatePage } from "@/features/dashboard";

// Renders the new agent page component.
export default async function NewAgentPage() {

  const user = await requireDashboardUser("/dashboard/agents/new");

  if (user.kind === "CLIENT") {notFound();}
  if (user.staff.role !== "ADMIN") {notFound();}
  return <AdminAgentCreatePage staff={user.staff} />;
  
}