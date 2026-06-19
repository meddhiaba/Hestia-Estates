"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";

type RedirectMode = "push" | "replace" | "none";
type RequestBody = Record<string, unknown> | null;

type EntityMutationButtonProps = {
  endpoint: string;
  method: "DELETE" | "PATCH" | "POST" | "PUT";
  body?: RequestBody | (() => RequestBody);
  confirmMessage?: string;
  idleLabel: string;
  pendingLabel: string;
  className: string;
  errorMessage: string;
  errorContext: string;
  errorClassName?: string;
  successMessage?: string;
  redirectTo?: string;
  redirectMode?: RedirectMode;
  refreshAfterSuccess?: boolean;
};

// Renders the entity mutation button component.
export default function EntityMutationButton({
  endpoint,
  method,
  body,
  confirmMessage,
  idleLabel,
  pendingLabel,
  className,
  errorMessage,
  errorContext,
  errorClassName = "rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700",
  successMessage,
  redirectTo,
  redirectMode = "push",
  refreshAfterSuccess = true,
}: EntityMutationButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handles click.
  async function handleClick() {
    if (loading) {
      return;
    }

    if (confirmMessage && !window.confirm(confirmMessage)) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const resolvedBody = typeof body === "function" ? body() : body;

      await apiFetchClient(endpoint, {
        method,
        body: resolvedBody ? JSON.stringify(resolvedBody) : undefined,
      });

      if (successMessage) {
        window.alert(successMessage);
      }

      if (redirectTo) {
        if (redirectMode === "replace") {
          router.replace(redirectTo);
        } else if (redirectMode === "push") {
          router.push(redirectTo);
        }
      }

      if (refreshAfterSuccess) {
        router.refresh();
      }
    } catch (err) {
      const display = toDisplayError(err, errorMessage, {
        context: errorContext,
      });
      setError(display.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={className}
      >
        {loading ? pendingLabel : idleLabel}
      </button>

      {error ? <div className={errorClassName}>{error}</div> : null}
    </div>
  );
}
