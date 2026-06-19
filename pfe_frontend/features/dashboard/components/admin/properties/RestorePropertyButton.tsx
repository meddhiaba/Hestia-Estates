"use client";

import EntityMutationButton from "@/features/dashboard/components/shared/actions/EntityMutationButton";

// Renders the restore property button component.
export default function RestorePropertyButton({
  propertyId,
}: {
  propertyId: string;
}) {
  return (
    <EntityMutationButton
      endpoint={`/properties/${propertyId}/restore`}
      method="PATCH"
      confirmMessage="Restore this archived property?"
      idleLabel="Restore"
      pendingLabel="Restoring..."
      className="inline-flex h-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
      errorMessage="Could not restore this property right now."
      errorContext="RestorePropertyButton.onRestore"
      errorClassName="text-xs text-red-600"
      successMessage="Property restored successfully."
    />
  );
}
