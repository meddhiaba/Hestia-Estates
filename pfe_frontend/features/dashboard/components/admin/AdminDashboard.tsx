import Link from "next/link";

import type { StaffUser } from "@/features/auth/staff";
import type { AgentSummary, Appointment, Client, Property } from "@/lib/models";
import { formatCurrencyTND } from "@/lib/format";
import { gouvernorateLabel, propertyStatusLabel, propertyTypeLabel, transactionTypeLabel } from "@/lib/labels";
import { buildDashboardPropertyHref } from "@/lib/propertyDashboard";
import DashboardHero from "@/features/dashboard/components/shared/DashboardHero";
import {
  DashboardDonutChart,
  DashboardLineChart,
  DashboardRankedBars,
  DashboardStatCard,
  type ChartDatum,
} from "@/features/dashboard/components/shared/DashboardCharts";
import {
  buildRecentDaysSeries,
  buildStatusChartData,
  dateKeyFromIso,
  safeList,
} from "@/features/dashboard/components/shared/dashboardUtils";

function getPropertyStatusClasses(status?: Property["status"]) {
  const styles: Record<string, string> = {
    AVAILABLE: "bg-green-100 text-green-700",
    UNDER_OFFER: "bg-amber-100 text-amber-700",
    SOLD: "bg-slate-200 text-slate-700",
    RENTED: "bg-gray-200 text-gray-700",
  };

  return styles[status || ""] || "bg-gray-100 text-gray-600";
}

// Renders the admin dashboard component.
export default async function AdminDashboard({ staff }: { staff: StaffUser }) {
  const displayName = staff.email?.split("@")[0]?.replace(/[._-]+/g, " ") ?? "Admin";

  const [agentsRes, propertiesRes, clientsRes, appointmentsRes] = await Promise.all([
    safeList<AgentSummary>("/agents?page=1&limit=100"),
    safeList<Property>("/properties?page=1&limit=100"),
    safeList<Client>("/clients?page=1&limit=100"),
    safeList<Appointment>("/appointments?page=1&limit=100"),
  ]);

  const agents = agentsRes?.data || [];
  const properties = propertiesRes?.data || [];
  const appointments = appointmentsRes?.data || [];

  const totalAgents = agentsRes?.pagination.total ?? agents.length;
  const totalProperties = propertiesRes?.pagination.total ?? properties.length;
  const totalClients = clientsRes?.pagination.total ?? (clientsRes?.data.length || 0);
  const totalAppointments = appointmentsRes?.pagination.total ?? appointments.length;

  const statusCounts = appointments.reduce<Record<string, number>>((acc, appointment) => {
    acc[appointment.status] = (acc[appointment.status] || 0) + 1;
    return acc;
  }, {});

  const statusData: ChartDatum[] = buildStatusChartData(statusCounts);
  const completedCount = statusCounts.COMPLETED || 0;
  const conversionRate = totalAppointments > 0 ? Math.round((completedCount / totalAppointments) * 100) : 0;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayVisits = appointments.filter((appointment) => {
    const key = dateKeyFromIso(appointment.start_time);
    return key === todayKey && appointment.status !== "CANCELLED";
  }).length;

  const trendData = buildRecentDaysSeries(appointments, 14);

  const topAgentsMap = new Map<string, number>();
  for (const appointment of appointments) {
    const name = appointment.agent
      ? `${appointment.agent.first_name} ${appointment.agent.last_name}`.trim()
      : "Unassigned";
    topAgentsMap.set(name, (topAgentsMap.get(name) || 0) + 1);
  }

  const topAgentsData: ChartDatum[] = Array.from(topAgentsMap.entries()).map(([label, value]) => ({
    label,
    value,
    color: "var(--brand-2)",
  }));

  const propertyStatusMap = properties.reduce<Record<string, number>>((acc, property) => {
    acc[property.status] = (acc[property.status] || 0) + 1;
    return acc;
  }, {});

  const propertyStatusData: ChartDatum[] = Object.entries(propertyStatusMap).map(([status, count]) => ({
    label: status.replace("_", " "),
    value: count,
    color: "var(--accent)",
  }));

  const propertyById = new Map(properties.map((property) => [property.id, property]));
  const propertyAppointmentCounts = appointments.reduce<Map<string, number>>((acc, appointment) => {
    if (!appointment.property_id) return acc;
    acc.set(appointment.property_id, (acc.get(appointment.property_id) || 0) + 1);
    return acc;
  }, new Map());

  const popularProperties = Array.from(propertyAppointmentCounts.entries())
    .map(([propertyId, count]) => {
      const property = propertyById.get(propertyId);
      const appointmentProperty = appointments.find((appointment) => appointment.property_id === propertyId)?.property;
      return {
        id: propertyId,
        count,
        property,
        title: property?.title || appointmentProperty?.title || "Unknown property",
      };
    })
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, 5);

  const popularPropertyMaxCount = Math.max(...popularProperties.map((item) => item.count), 1);

  return (
    <section className="space-y-6">
      <DashboardHero
        badgeIconClassName="fa-solid fa-chart-line text-brand"
        badgeLabel="Admin Intelligence"
        title="Operations dashboard"
        description={`Welcome ${displayName}. This view gives you a fast operational read of appointments, portfolio health, and team activity.`}
        actions={
          <>
            <Link
              href="/dashboard/calendar"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
            >
              Calendar
            </Link>
            <Link
              href="/dashboard/appointments"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90"
            >
              Appointments
            </Link>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <DashboardStatCard title="Agents" value={totalAgents} hint="Team members in platform" iconClassName="fa-solid fa-user-tie" />
        <DashboardStatCard title="Properties" value={totalProperties} hint="Listings currently tracked" iconClassName="fa-solid fa-building" />
        <DashboardStatCard title="Clients" value={totalClients} hint="Registered buyers and renters" iconClassName="fa-solid fa-users" />
        <DashboardStatCard title="Appointments" value={totalAppointments} hint="Visits in current dataset" iconClassName="fa-solid fa-calendar-check" />
        <DashboardStatCard title="Today Visits" value={todayVisits} hint="Scheduled + confirmed for today" iconClassName="fa-solid fa-calendar-day" />
        <DashboardStatCard title="Completion Rate" value={`${conversionRate}%`} hint="Completed visits / total visits" iconClassName="fa-solid fa-bullseye" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <DashboardLineChart
          title="Appointment Activity (Last 14 Days)"
          subtitle="Track daily visit volume and detect demand spikes."
          data={trendData}
        />
        <DashboardDonutChart
          title="Appointment Status Mix"
          subtitle="Monitor scheduling quality and delivery outcomes."
          data={statusData}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <DashboardRankedBars
          title="Top Performing Agents"
          subtitle="Ranked by appointment volume in recent data."
          data={topAgentsData}
        />
        <DashboardRankedBars
          title="Property Pipeline"
          subtitle="Distribution of listings by portfolio status."
          data={propertyStatusData}
        />
      </div>

      <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Popular Properties</h3>
            <p className="mt-1 text-sm text-muted">
              Most-booked listings in the current appointment dataset.
            </p>
          </div>
          <Link
            href="/dashboard/properties"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
          >
            View properties
          </Link>
        </div>

        {popularProperties.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {popularProperties.map((item, index) => {
              const property = item.property;
              const statusLabel = property?.status ? propertyStatusLabel[property.status] : "Unknown";
              const transactionLabel = property?.transaction_type ? transactionTypeLabel[property.transaction_type] : null;
              const typeLabel = property?.type ? propertyTypeLabel[property.type] : null;
              const width = Math.max(10, (item.count / popularPropertyMaxCount) * 100);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-border bg-surface-2/55 p-4"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={buildDashboardPropertyHref(item.id)}
                            className="block truncate text-base font-semibold text-foreground transition hover:text-brand"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                            {transactionLabel ? <span>{transactionLabel}</span> : null}
                            {typeLabel ? <span>{typeLabel}</span> : null}
                            <span className={`rounded-full px-2 py-1 font-medium ${getPropertyStatusClasses(property?.status)}`}>
                              {statusLabel}
                            </span>
                            {property?.gouvernorats ? <span>{gouvernorateLabel[property.gouvernorats]}</span> : null}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="text-muted">Appointment volume</span>
                          <span className="font-semibold text-foreground">
                            {item.count} appointment{item.count === 1 ? "" : "s"}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-border/50">
                          <div
                            className="h-2.5 rounded-full bg-brand"
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                      <div className="text-sm text-muted">Price</div>
                      <div className="text-base font-semibold text-foreground">
                        {property ? formatCurrencyTND(property.price) : "N/A"}
                      </div>
                      <Link
                        href={buildDashboardPropertyHref(item.id)}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-white px-3 text-xs font-semibold text-foreground shadow-sm transition hover:bg-surface"
                      >
                        Open listing
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
            No property demand data available yet.
          </div>
        )}
      </article>
    </section>
  );
}
