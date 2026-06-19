"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import type { AgentStatus } from "@/lib/models";

// Renders the toggle agent status button component.
export default function ToggleAgentStatusButton({
  agentId,
  currentStatus,
  redirectTo = "/dashboard/agents",
  variant = "ghost",
}: {
  agentId: string;
  currentStatus: AgentStatus;
  redirectTo?: string;
  variant?: "solid" | "ghost";
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSuspended = currentStatus === "SUSPENDED";
  const nextStatus: AgentStatus = isSuspended ? "ACTIVE" : "SUSPENDED";

  // Handles toggle.
  async function handleToggle() {
    if (currentStatus === "DELETED" || loading) return;

    const confirmed = window.confirm(
      isSuspended
        ? "Are you sure you want to activate this agent?"
        : "Are you sure you want to suspend this agent?",
    );

    if (!confirmed) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetchClient(`/agents/${agentId}`, {
        method: "PUT",
        body: JSON.stringify({
          status: nextStatus,
          deleted_at: null,
        }),
      });

      router.push(redirectTo);
      router.refresh();
    } 
    catch (err) {
      const display = toDisplayError(err, "We could not update the agent status. Please try again.", {
        context: "ToggleAgentStatusButton.handleToggle",
      });
      setError(display.message);
      setLoading(false);
    }
    finally {
      setLoading(false);
    }
  }

  if (currentStatus === "DELETED") {return null;}

  const className =
    variant === "solid"
      ? "inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60"
      : "inline-flex h-10 items-center justify-center rounded-xl border border-gray-300 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className={className}
      >
        {loading ? "Saving..." : isSuspended ? "Activate" : "Suspend"}
      </button>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}
    </div>
  );
}
