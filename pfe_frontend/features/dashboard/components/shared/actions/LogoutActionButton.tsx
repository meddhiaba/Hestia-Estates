"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetchClient } from "@/lib/api/client";

type LogoutActionButtonProps = {
  endpoint: string;
  redirectTo: string;
  redirectMode?: "push" | "replace";
};

// Renders the logout action button component.
export default function LogoutActionButton({
  endpoint,
  redirectTo,
  redirectMode = "push",
}: LogoutActionButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Handles logout.
  async function handleLogout() {
    if (loading) {
      return;
    }

    setLoading(true);

    try {
      await apiFetchClient(endpoint, { method: "POST" });
      if (redirectMode === "replace") {
        router.replace(redirectTo);
      } else {
        router.push(redirectTo);
      }
      router.refresh();
    } catch (err) {
      console.error("Logout failed", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      className="rounded-lg border border-border px-3 py-1 text-sm font-medium text-foreground hover:bg-surface-2 disabled:opacity-60"
    >
      {loading ? "Logging out..." : "Logout"}
    </button>
  );
}
