type AdminCalendarFiltersProps = {
  actionPath: string;
  currentDate: string;
  currentView: "month" | "week" | "day" | "agenda";
  currentAgentId?: string;
  currentLayout?: "combined" | "grouped";
  currentStatus?: string;
  agents: { id: string; name: string }[];
};

// Renders the admin calendar filters component.
export default function AdminCalendarFilters({
  actionPath,
  currentDate,
  currentView,
  currentAgentId = "all",
  currentLayout = "combined",
  currentStatus = "",
  agents,
}: AdminCalendarFiltersProps) {
  return (
    <form
      action={actionPath}
      method="get"
      className="grid max-w-full grid-cols-1 gap-4 rounded-3xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4"
    >
      <input type="hidden" name="date" value={currentDate} />
      <input type="hidden" name="view" value={currentView} />

      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Agent</span>
        <select
          name="agentId"
          defaultValue={currentAgentId}
          className="h-11 w-full min-w-0 max-w-full rounded-2xl border border-border bg-background px-3 text-sm outline-none focus:border-brand/40"
        >
          <option value="all">All agents</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Layout</span>
        <select
          name="layout"
          defaultValue={currentLayout}
          className="h-11 w-full min-w-0 max-w-full rounded-2xl border border-border bg-background px-3 text-sm outline-none focus:border-brand/40"
        >
          <option value="combined">Combined</option>
          <option value="grouped">Grouped by agent</option>
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Status</span>
        <select
          name="status"
          defaultValue={currentStatus}
          className="h-11 w-full min-w-0 max-w-full rounded-2xl border border-border bg-background px-3 text-sm outline-none focus:border-brand/40"
        >
          <option value="">All statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </label>

      <div className="flex min-w-0 items-end">
        <button
          type="submit"
          className="h-11 w-full rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-sm hover:bg-brand/90 sm:w-auto"
        >
          Apply
        </button>
      </div>
    </form>
  );
}
