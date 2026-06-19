// import Link from "next/link";

// import type { AgentSummary } from "@/lib/models";
// import type { StaffUser } from "@/features/auth/staff";
// import DeleteAgentButton from "@/features/dashboard/components/admin/agents/DeleteAgentButton";
// import ToggleAgentStatusButton from "@/features/dashboard/components/admin/agents/ToggleAgentStatusButton";

// export default function AdminAgentsPage({
//   staff,
//   agents,
// }: {
//   staff: StaffUser;
//   agents: AgentSummary[];
// }) {
//   return (
//     <section className="space-y-6">
//       {/* HEADER */}
//       <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
//         <div>
//           <h1 className="text-2xl font-bold">Agents</h1>
//           <p className="text-sm text-gray-600">
//             Manage all agents as {staff.first_name}.
//           </p>
//         </div>

//         <Link
//           href="/dashboard/agents/new"
//           className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90"
//         >
//           + Add Agent
//         </Link>
//       </div>

//       {/* TABLE */}
//       <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
//         <table className="min-w-full text-sm">
//           <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
//             <tr>
//               <th className="px-6 py-4">Agent</th>
//               <th className="px-6 py-4">Contact</th>
//               <th className="px-6 py-4">Status</th>
//               <th className="px-6 py-4 text-right">Actions</th>
//             </tr>
//           </thead>

//           <tbody>
//             {agents.length > 0 ? (
//               agents.map((agent) => (
//                 <tr
//                   key={agent.id}
//                   className="border-t border-gray-100 hover:bg-gray-50 transition"
//                 >
//                   {/* AGENT IDENTITY */}
//                   <td className="px-6 py-4">
//                     <div className="flex items-center gap-4">
//                       {/* AVATAR */}
//                       <div className="w-11 h-11 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold text-gray-600">
//                         {agent.first_name?.[0]}
//                         {agent.last_name?.[0]}
//                       </div>

//                       {/* NAME + META */}
//                       <div>
//                         <p className="font-semibold text-gray-900">
//                           {agent.first_name} {agent.last_name}
//                         </p>

//                         <p className="text-xs text-gray-500">
//                           Agent ID: {agent.id.slice(0, 6)}
//                         </p>
//                       </div>
//                     </div>
//                   </td>

//                   {/* CONTACT */}
//                   <td className="px-6 py-4">
//                     <div className="space-y-1">
//                       <p className="text-gray-900">{agent.email ?? "-"}</p>
//                       <p className="text-xs text-gray-500">
//                         {agent.phone ?? "No phone"}
//                       </p>
//                     </div>
//                   </td>

//                   {/* STATUS + MINI STATS */}
//                   <td className="px-6 py-4">
//                     <div className="space-y-2">
//                       <StatusBadge status={agent.status} />

//                       <div className="text-xs text-gray-500 space-x-3">
//                         <span>
//                           🏠 {agent._count?.properties ?? 0}
//                         </span>
//                         <span>
//                           📅 {agent._count?.appointments ?? 0}
//                         </span>
//                       </div>
//                     </div>
//                   </td>

//                   {/* ACTIONS */}
//                   <td className="px-6 py-4">
//                     <div className="grid grid-cols-2 gap-2">
//                       <Link
//                         href={`/dashboard/agents/${agent.id}`}
//                         className="flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 hover:bg-gray-200"
//                       >
//                         View
//                       </Link>

//                       <Link
//                         href={`/dashboard/agents/${agent.id}/edit`}
//                         className="flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-600 hover:bg-blue-100"
//                       >
//                         Edit
//                       </Link>
                      
//                       {agent.status ? (
//                         <ToggleAgentStatusButton
//                           agentId={agent.id}
//                           currentStatus={agent.status}
//                         />
//                       ) : null}

//                       {agent.status !== "DELETED" ? (
//                         <DeleteAgentButton
//                           agentId={agent.id}
//                           variant="ghost"
//                         />
//                       ) : null}
//                     </div>
//                   </td>
//                 </tr>
//               ))
//             ) : (
//               <tr>
//                 <td
//                   colSpan={4}
//                   className="px-6 py-10 text-center text-gray-500"
//                 >
//                   No agents found.
//                 </td>
//               </tr>
//             )}
//           </tbody>
//         </table>
//       </div>
//     </section>
//   );
// }

// /* ---------- STATUS BADGE ---------- */

// function StatusBadge({ status }: { status?: string | null }) {
//   const styles: Record<string, string> = {
//     ACTIVE: "bg-green-100 text-green-700",
//     SUSPENDED: "bg-yellow-100 text-yellow-700",
//     DELETED: "bg-red-100 text-red-700",
//   };

//   return (
//     <span
//       className={`px-2 py-1 rounded-full text-xs font-semibold ${
//         styles[status || ""] || "bg-gray-100 text-gray-500"
//       }`}
//     >
//       {status || "Unknown"}
//     </span>
//   );
// }

import Link from "next/link";

import type { Pagination as PaginationType } from "@/lib/api/types";
import type { AgentSummary } from "@/lib/models";
import type { StaffUser } from "@/features/auth/staff";

import DeleteAgentButton from "@/features/dashboard/components/admin/agents/DeleteAgentButton";
import RestoreAgentButton from "@/features/dashboard/components/admin/agents/RestoreAgentButton";
import ToggleAgentStatusButton from "@/features/dashboard/components/admin/agents/ToggleAgentStatusButton";
import AdminAgentFilters from "@/features/dashboard/components/admin/agents/AdminAgentFilters";
import AdminArchiveTabs from "@/features/dashboard/components/shared/archive/AdminArchiveTabs";
import Pagination from "@/components/Pagination";
import PerPageSelect from "@/components/PerPageSelect";
import { composeEmailHref } from "@/lib/email";

type PageSearchParams = Record<string, string | string[] | undefined>;

// Returns single search param.
function getSingleSearchParam(
  searchParams: PageSearchParams,
  key: string,
  fallback = "",
) {
  const value = searchParams[key];

  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }

  return value ?? fallback;
}

// Builds agent href.
function buildAgentHref(agentId: string, suffix = "") {
  return `/dashboard/agents/${encodeURIComponent(agentId)}${suffix}`;
}

// Renders the admin agents page component.
export default function AdminAgentsPage({
  staff,
  agents,
  pagination,
  searchParams,
}: {
  staff: StaffUser;
  agents: AgentSummary[];
  pagination: PaginationType;
  searchParams: PageSearchParams;
}) {
  const currentLimit = Number(
    getSingleSearchParam(searchParams, "limit", String(pagination.limit || 10)),
  );

  const currentSearch = getSingleSearchParam(searchParams, "search", "");
  const currentStatus = getSingleSearchParam(searchParams, "status", "");
  const currentArchiveStatus = getSingleSearchParam(searchParams, "archive_status", "unarchived");
  const currentArchiveView: "all" | "archived" | "unarchived" =
    currentArchiveStatus === "archived" || currentArchiveStatus === "all"
      ? currentArchiveStatus
      : "unarchived";

  return (
    <section className="max-w-full space-y-6">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold">Agents</h1>
          <p className="text-sm text-gray-600">
            Manage all agents as {staff.first_name}.
          </p>
        </div>

        <Link
          href="/dashboard/agents/new"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90"
        >
          + Add Agent
        </Link>
      </div>

      <AdminArchiveTabs
        basePath="/dashboard/agents"
        currentArchiveStatus={currentArchiveView}
        entityLabel="agents"
        preserveParams={{
          search: currentSearch || undefined,
          status: currentStatus || undefined,
          limit: String(currentLimit),
        }}
      />

      {/* FILTERS */}
      <AdminAgentFilters
        actionPath="/dashboard/agents"
        currentSearch={currentSearch}
        currentStatus={currentStatus}
        currentArchiveStatus={currentArchiveStatus}
        currentLimit={currentLimit}
      />

      {/* PAGINATION SUMMARY + PAGE SIZE */}
      <div className="flex flex-col gap-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {pagination.total} agents found
          </p>
          <p className="text-xs text-gray-500">
            Page {pagination.page} of {pagination.totalPages || 1}
          </p>
        </div>

        <div className="[&_form]:justify-end [&_label]:text-gray-600 [&_select]:rounded-xl [&_select]:border-gray-200 [&_select]:bg-white [&_select]:shadow-sm">
          <PerPageSelect
            actionPath="/dashboard/agents"
            currentLimit={currentLimit}
            currentSearch={currentSearch}
            searchParamName="search"
            preserveParams={{
              status: currentStatus || undefined,
              archive_status: currentArchiveStatus || undefined,
            }}
            options={[3, 10, 20, 50]}
          />
        </div>
      </div>

      {/* TABLE */}
      <div className="max-w-full rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-4">Agent</th>
                <th className="px-6 py-4 min-w-[220px] w-[220px]">Contact</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right min-w-[200px] w-[200px] whitespace-nowrap">Actions</th>
              </tr>
            </thead>

            <tbody>
              {agents.length > 0 ? (
                agents.map((agent) => {
                  const isArchived = agent.status === "DELETED" || Boolean(agent.deleted_at);
                  return (
                  <tr key={agent.id} className="border-t border-gray-100 transition hover:bg-gray-50">
                  {/* AGENT IDENTITY */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      {/* AVATAR */}
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-bold text-gray-600">
                        {agent.first_name?.[0]}
                        {agent.last_name?.[0]}
                      </div>

                      {/* NAME + META */}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">
                          {agent.first_name} {agent.last_name}
                        </p>

                        <p className="text-xs text-gray-500">
                          Agent ID: {agent.id.slice(0, 6)}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* CONTACT */}
                  <td className="px-6 py-4 min-w-[220px] w-[220px] align-top">
                    <div className="min-w-0 space-y-1">
                      <p className="break-all text-gray-900 md:break-normal">
                        {agent.email ? (
                          <a
                            href={composeEmailHref({
                              to: agent.email,
                              subject: "Hestia admin follow-up",
                              body: `Hello ${agent.first_name},\n\n`,
                              preferGmail: true,
                            })}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline"
                          >
                            {agent.email}
                          </a>
                        ) : (
                          "-"
                        )}
                      </p>
                      <p className="break-all text-xs text-gray-500 md:break-normal">
                        {agent.phone ?? "No phone"}
                      </p>
                    </div>
                  </td>

                  {/* STATUS + MINI STATS */}
                  <td className="px-6 py-4">
                    <div className="space-y-2">
                      <StatusBadge status={agent.status} />

                      <div className="space-x-3 text-xs text-gray-500">
                        <span>🏠 {agent._count?.properties ?? 0}</span>
                        <span>📅 {agent._count?.appointments ?? 0}</span>
                      </div>
                    </div>
                  </td>

                  {/* ACTIONS */}
                  <td className="px-6 py-4 min-w-[200px] w-[200px] align-middle">
                    <div className="grid min-w-[200px] w-[200px] grid-cols-2 gap-2">
                      <Link
                        href={buildAgentHref(agent.id)}
                        className="flex h-10 w-full items-center justify-center whitespace-nowrap rounded-lg bg-gray-100 px-3 text-xs font-medium hover:bg-gray-200"
                      >
                        View
                      </Link>

                      <Link
                        href={buildAgentHref(agent.id, "/edit")}
                        prefetch={false}
                        className="flex h-10 w-full items-center justify-center whitespace-nowrap rounded-lg bg-blue-50 px-3 text-xs font-medium text-blue-600 hover:bg-blue-100"
                      >
                        Edit
                      </Link>

                      {agent.status && !isArchived ? (
                        <ToggleAgentStatusButton
                          agentId={agent.id}
                          currentStatus={agent.status}
                        />
                      ) : null}

                      {!isArchived ? (
                        <DeleteAgentButton agentId={agent.id} variant="ghost" />
                      ) : (
                        <RestoreAgentButton agentId={agent.id} />
                      )}
                    </div>
                  </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-gray-500">
                    No agents found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PAGINATION */}
      <div className="[&>div]:rounded-3xl [&>div]:border-gray-200 [&>div]:bg-white [&>div]:shadow-sm [&_a]:rounded-xl">
        <Pagination
          basePath="/dashboard/agents"
          searchParams={searchParams}
          pagination={pagination}
        />
      </div>
    </section>
  );
}

/* ---------- STATUS BADGE ---------- */

function StatusBadge({ status }: { status?: string | null }) {
  const styles: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-700",
    SUSPENDED: "bg-yellow-100 text-yellow-700",
    DELETED: "bg-red-100 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-2 py-1 text-xs font-semibold ${
        styles[status || ""] || "bg-gray-100 text-gray-500"
      }`}
    >
      {status || "Unknown"}
    </span>
  );
}
