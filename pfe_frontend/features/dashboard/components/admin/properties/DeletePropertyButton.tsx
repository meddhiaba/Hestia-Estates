"use client";

import EntityMutationButton from "@/features/dashboard/components/shared/actions/EntityMutationButton";

// Renders the delete property button component.
export default function DeletePropertyButton({
  propertyId,
  redirectTo = "/dashboard/properties",
  variant = "danger",
}: {
  propertyId: string;
  redirectTo?: string;
  variant?: "danger" | "ghost";
}) {
  const className =
    variant === "danger"
      ? "inline-flex h-11 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
      : "inline-flex h-10 items-center justify-center rounded-xl border border-red-200 px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60";

  return (
    <EntityMutationButton
      endpoint={`/properties/${propertyId}`}
      method="DELETE"
      confirmMessage="Are you sure you want to delete this property? This action cannot be undone."
      idleLabel="Delete"
      pendingLabel="Deleting..."
      className={className}
      errorMessage="We could not archive this property right now. Please try again."
      errorContext="DeletePropertyButton.handleDelete"
      redirectTo={redirectTo}
    />
  );
}
