"use client";

import type { DisplayError } from "@/lib/api/error-display";

// Renders the api error alert component.
export default function ApiErrorAlert({
  error,
  className = "",
}: {
  error: DisplayError;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 ${className}`}>
      <div>{error.message}</div>
      {error.details.length > 0 ? (
        <ul className="mt-2 list-disc pl-5 text-xs">
          {error.details.map((detail, index) => (
            <li key={`${detail}-${index}`}>{detail}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

