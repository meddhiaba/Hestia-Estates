import Link from "next/link";

import type { StaffUser } from "@/features/auth/staff";
import type { Appointment, Property } from "@/lib/models";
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

// Renders the agent dashboard component.
export default async function AgentDashboard({ staff }: { staff: StaffUser }) {
  const [appointmentsRes, propertiesRes] = await Promise.all([
    safeList<Appointment>(`/appointments?page=1&limit=100&agent_id=${staff.id}`),
    safeList<Property>(`/properties?page=1&limit=100&agent_id=${staff.id}`),
  ]);

  const appointments = appointmentsRes?.data || [];
  const properties = propertiesRes?.data || [];

  const totalAppointments = appointmentsRes?.pagination.total ?? appointments.length;
  const assignedProperties = propertiesRes?.pagination.total ?? properties.length;

  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const next7 = new Date(now);
  next7.setUTCDate(next7.getUTCDate() + 7);

  const activeAppointments = appointments.filter((appointment) => appointment.status !== "CANCELLED");
  const todayVisits = activeAppointments.filter((appointment) => dateKeyFromIso(appointment.start_time) === todayKey).length;
  const upcomingWeek = activeAppointments.filter((appointment) => {
    const date = new Date(appointment.start_time);
    if (Number.isNaN(date.getTime())) return false;
    return date >= now && date <= next7;
  }).length;

  const completed = appointments.filter((appointment) => appointment.status === "COMPLETED").length;
  const completionRate = totalAppointments > 0 ? Math.round((completed / totalAppointments) * 100) : 0;

  const statusMap = appointments.reduce<Record<string, number>>((acc, appointment) => {
    acc[appointment.status] = (acc[appointment.status] || 0) + 1;
    return acc;
  }, {});
  const statusData: ChartDatum[] = buildStatusChartData(statusMap);

  const trendData = buildRecentDaysSeries(appointments, 10);

  const propertyDemandMap = new Map<string, number>();
  for (const appointment of appointments) {
    const title = appointment.property?.title || "Property visit";
    propertyDemandMap.set(title, (propertyDemandMap.get(title) || 0) + 1);
  }

  const propertyDemandData: ChartDatum[] = Array.from(propertyDemandMap.entries()).map(([label, value]) => ({
    label,
    value,
    color: "var(--brand-2)",
  }));

  const transactionMixMap = properties.reduce<Record<string, number>>((acc, property) => {
    const key = property.transaction_type === "RENT" ? "Rent portfolio" : "Sale portfolio";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const transactionMixData: ChartDatum[] = Object.entries(transactionMixMap).map(([label, value]) => ({
    label,
    value,
    color: label.includes("Rent") ? "var(--accent)" : "var(--brand)",
  }));

  return (
    <section className="space-y-6">
      <DashboardHero
        badgeIconClassName="fa-solid fa-briefcase text-brand"
        badgeLabel="Agent Control Center"
        title="Performance overview"
        description={`Welcome ${staff.first_name}. Track your visits, demand by property, and pipeline quality in one place.`}
        actions={
          <>
            <Link
              href="/dashboard/properties"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
            >
              My properties
            </Link>
            <Link
              href="/dashboard/calendar"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90"
            >
              My calendar
            </Link>
            <Link
              href="/dashboard/profile"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
            >
              Profile
            </Link>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DashboardStatCard title="Appointments" value={totalAppointments} hint="Visits in current dataset" iconClassName="fa-solid fa-calendar-check" />
        <DashboardStatCard title="Today Visits" value={todayVisits} hint="Scheduled + confirmed today" iconClassName="fa-solid fa-calendar-day" />
        <DashboardStatCard title="Next 7 Days" value={upcomingWeek} hint="Upcoming active appointments" iconClassName="fa-solid fa-hourglass-half" />
        <DashboardStatCard title="Assigned Properties" value={assignedProperties} hint="Listings under your responsibility" iconClassName="fa-solid fa-house-user" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <DashboardLineChart
          title="Visit Activity (Last 10 Days)"
          subtitle="Daily appointment flow to manage workload pace."
          data={trendData}
        />
        <DashboardDonutChart
          title="Status Distribution"
          subtitle={`Completion rate: ${completionRate}% across tracked appointments.`}
          data={statusData}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <DashboardRankedBars
          title="Most Requested Properties"
          subtitle="Properties generating the highest visit demand."
          data={propertyDemandData}
        />
        <DashboardRankedBars
          title="Portfolio Transaction Mix"
          subtitle="How your assigned portfolio is split between rent and sale."
          data={transactionMixData}
        />
      </div>
    </section>
  );
}
