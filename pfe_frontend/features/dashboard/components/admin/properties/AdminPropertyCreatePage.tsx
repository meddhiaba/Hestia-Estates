import type { AgentSummary } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";
import PropertyForm from "@/features/dashboard/components/shared/properties/PropertyForm";

// Renders the admin property create page component.
export default function AdminPropertyCreatePage({
  staff,
  agents,
}: {
  staff: StaffUser;
  agents: AgentSummary[];
}) {
  return (
    <section className="w-full max-w-none space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-gray-900">Create Property</h1>
        <p className="text-sm text-gray-600">
          Create a new listing and prepare its media before publishing. Signed in as {staff.first_name}.
        </p>
      </div>

      <PropertyForm mode="create" agents={agents} />
    </section>
  );
}


// import type { AgentSummary } from "@/lib/models";
// import type { StaffUser } from "@/features/auth/staff";
// import PropertyForm from "@/features/dashboard/components/shared/properties/PropertyForm";

// export default function AdminPropertyCreatePage({
//   staff,
//   agents,
// }: {
//   staff: StaffUser;
//   agents: AgentSummary[];
// }) {
//   return (
//     <section className="space-y-6">
//       <div>
//         <h1 className="text-2xl font-bold">Create Property</h1>
//         <p className="text-sm text-gray-600">
//           Adding a new property as admin {staff.first_name}.
//         </p>
//       </div>

//       <PropertyForm mode="create" agents={agents} />
//     </section>
//   );
// }
