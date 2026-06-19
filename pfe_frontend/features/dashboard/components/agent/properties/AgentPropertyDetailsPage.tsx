import type { Property } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import PropertyDetailsCard from "@/features/dashboard/components/shared/properties/PropertyDetailsCard";

// Renders the agent property details page component.
export default function AgentPropertyDetailsPage({
  staff,
  property,
}: {
  staff: StaffUser;
  property: Property;
}) {
  return (
    <section className="w-full max-w-none space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Property Details</h1>
        <p className="text-sm text-gray-600">
          Viewing assigned property as agent {staff.first_name}.
        </p>
      </div>

      <PropertyDetailsCard property={property} />
    </section>
  );
}
