import Link from "next/link";

import type { Property } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import { buildDashboardPropertyEditHref } from "@/lib/propertyDashboard";
import PropertyDetailsCard from "@/features/dashboard/components/shared/properties/PropertyDetailsCard";
import DeletePropertyButton from "@/features/dashboard/components/admin/properties/DeletePropertyButton";

// Renders the admin property details page component.
export default function AdminPropertyDetailsPage({
  staff,
  property,
}: {
  staff: StaffUser;
  property: Property;
}) {
  return (
    <section className="w-full max-w-none space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Property Details</h1>
          <p className="text-sm text-gray-600">
            Viewing as admin {staff.first_name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={buildDashboardPropertyEditHref(property.id)}
            prefetch={false}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            Edit Property
          </Link>

          <DeletePropertyButton propertyId={property.id} />
        </div>
      </div>

      <PropertyDetailsCard property={property} />
    </section>
  );
}
