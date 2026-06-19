import type { StaffUser } from "@/features/auth/staff";
import AgentForm from "@/features/dashboard/components/shared/agents/AgentForm";

// Renders the admin agent create page component.
export default function AdminAgentCreatePage({
  staff,
}: {
  staff: StaffUser;
}) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Create Agent</h1>
        <p className="text-sm text-gray-600">
          Adding a new agent as admin {staff.first_name}.
        </p>
      </div>

      <AgentForm mode="create" />
    </section>
  );
}