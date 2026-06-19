"use client";

import EntityMutationButton from "@/features/dashboard/components/shared/actions/EntityMutationButton";

// Renders the delete agent button component.
export default function DeleteAgentButton({
  agentId,
  redirectTo = "/dashboard/agents",
  variant = "danger",
}: {
  agentId: string;
  redirectTo?: string;
  variant?: "danger" | "ghost";
}) {
  const className =
    variant === "danger"
      ? "inline-flex h-11 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
      : "inline-flex h-10 items-center justify-center rounded-xl border border-red-200 px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60";

  return (
    <EntityMutationButton
      endpoint={`/agents/${agentId}`}
      method="PUT"
      body={() => ({
        status: "DELETED",
        deleted_at: new Date().toISOString(),
      })}
      confirmMessage="Confirm delete: this agent will be archived (soft delete) and hidden from normal lists. Continue?"
      idleLabel="Delete"
      pendingLabel="Deleting..."
      className={className}
      errorMessage="We could not archive this agent right now. Please try again."
      errorContext="DeleteAgentButton.handleDeactivate"
      successMessage="Agent deleted successfully."
      redirectTo={redirectTo}
    />
  );
}
