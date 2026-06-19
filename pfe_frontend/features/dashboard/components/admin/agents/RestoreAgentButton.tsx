"use client";

import EntityMutationButton from "@/features/dashboard/components/shared/actions/EntityMutationButton";

// Renders the restore agent button component.
export default function RestoreAgentButton({
  agentId,
}: {
  agentId: string;
}) {
  return (
    <EntityMutationButton
      endpoint={`/agents/${agentId}/restore`}
      method="PATCH"
      confirmMessage="Restore this archived agent as suspended?"
      idleLabel="Restore"
      pendingLabel="Restoring..."
      className="inline-flex h-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
      errorMessage="Could not restore this agent right now."
      errorContext="RestoreAgentButton.onRestore"
      errorClassName="text-xs text-red-600"
      successMessage="Agent restored successfully."
    />
  );
}
