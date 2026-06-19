import { requireDashboardUser } from "@/features/auth/dashboard";
import { AdminDashboard } from "@/features/dashboard";
import { AgentDashboard } from "@/features/dashboard";
import { ClientDashboard } from "@/features/dashboard";

// Renders the dashboard page component.
export default async function DashboardPage() {
  const user = await requireDashboardUser("/dashboard");

  if (user.kind === "CLIENT") { return <ClientDashboard client={user.client} />;}

  if (user.staff.role === "ADMIN") { return <AdminDashboard staff={user.staff} />;}

  if (user.staff.role === "AGENT") { return <AgentDashboard staff={user.staff} />;}

  return null;
  
}