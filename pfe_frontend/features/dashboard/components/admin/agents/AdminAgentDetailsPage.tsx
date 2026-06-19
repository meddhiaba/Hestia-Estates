import Link from "next/link";

import type { AgentSummary } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import AgentDetailsCard from "@/features/dashboard/components/shared/agents/AgentDetailsCard";
import DeleteAgentButton from "@/features/dashboard/components/admin/agents/DeleteAgentButton";
import ToggleAgentStatusButton from "@/features/dashboard/components/admin/agents/ToggleAgentStatusButton";

// Builds agent href.
function buildAgentHref(agentId: string, suffix = "") {
  return `/dashboard/agents/${encodeURIComponent(agentId)}${suffix}`;
}

// Renders the admin agent details page component.
export default function AdminAgentDetailsPage({
  staff,
  agent,
}: {
  staff: StaffUser;
  agent: AgentSummary;
}) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Agent Details</h1>
          <p className="text-sm text-gray-600">
            Viewing as admin {staff.first_name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={buildAgentHref(agent.id, "/edit")}
            prefetch={false}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            Edit Agent
          </Link>

          {agent.status ? (
            <ToggleAgentStatusButton
              agentId={agent.id}
              currentStatus={agent.status}
              variant="solid"
            />
          ) : null}

          {agent.status !== "DELETED" ? (
            <DeleteAgentButton agentId={agent.id} />
          ) : null}
        </div>
      </div>

      <AgentDetailsCard agent={agent} />
    </section>
  );
}
