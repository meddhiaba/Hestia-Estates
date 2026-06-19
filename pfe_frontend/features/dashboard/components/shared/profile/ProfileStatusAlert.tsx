"use client";

import ApiErrorAlert from "@/components/common/ApiErrorAlert";

type ProfileStatusAlertProps = {
  status: {
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null;
};

// Renders the profile status alert component.
export default function ProfileStatusAlert({ status }: ProfileStatusAlertProps) {
  if (!status) {
    return null;
  }

  if (status.type === "success") {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
      >
        {status.message}
      </div>
    );
  }

  return (
    <ApiErrorAlert
      error={{ message: status.message, details: status.details || [] }}
      className="rounded-xl"
    />
  );
}
