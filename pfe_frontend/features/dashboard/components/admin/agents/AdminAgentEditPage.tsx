import type { AgentSummary } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import AgentForm from "@/features/dashboard/components/shared/agents/AgentForm";

// Renders the admin agent edit page component.
export default function AdminAgentEditPage({staff,agent}: {
  staff: StaffUser;
  agent: AgentSummary;
}) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Edit Agent</h1>
        <p className="text-sm text-gray-600">
          Updating agent as admin {staff.first_name}.
        </p>
      </div>

      <AgentForm mode="edit" agent={agent} />
    </section>
  );
}