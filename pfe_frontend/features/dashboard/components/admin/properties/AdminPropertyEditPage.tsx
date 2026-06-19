import type { AgentSummary, Property } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import PropertyForm from "@/features/dashboard/components/shared/properties/PropertyForm";

// Renders the admin property edit page component.
export default function AdminPropertyEditPage({
  staff,
  property,
  agents,
}: {
  staff: StaffUser;
  property: Property;
  agents: AgentSummary[];
}) {
  return (
    <section className="w-full max-w-none space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-gray-900">Edit Property</h1>
        <p className="text-sm text-gray-600">
          Update listing details, reorder media, and stage removals safely before saving. Signed in as {staff.first_name}.
        </p>
      </div>

      <PropertyForm mode="edit" property={property} agents={agents} />
    </section>
  );
}

// import type { AgentSummary, Property } from "@/lib/models";
// import type { StaffUser } from "@/features/auth/staff";
// import PropertyForm from "@/features/dashboard/components/shared/properties/PropertyForm";

// export default function AdminPropertyEditPage({
//   staff,
//   property,
//   agents,
// }: {
//   staff: StaffUser;
//   property: Property;
//   agents: AgentSummary[];
// }) {
//   return (
//     <section className="space-y-6">
//       <div>
//         <h1 className="text-2xl font-bold">Edit Property</h1>
//         <p className="text-sm text-gray-600">
//           Updating property as admin {staff.first_name}.
//         </p>
//       </div>

//       <PropertyForm mode="edit" property={property} agents={agents} />
//     </section>
//   );
// }
