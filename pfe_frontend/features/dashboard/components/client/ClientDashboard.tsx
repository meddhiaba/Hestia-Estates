import Link from "next/link";

import type { ClientUser } from "@/features/auth/client";
import type { ApiItemSuccess } from "@/lib/api/types";
import type { ClientDashboardData } from "@/lib/models";
import { apiFetchServer } from "@/lib/api/server";
import DashboardHero from "@/features/dashboard/components/shared/DashboardHero";
import {
  DashboardDonutChart,
  DashboardLineChart,
  DashboardRankedBars,
  DashboardStatCard,
  type ChartDatum,
} from "@/features/dashboard/components/shared/DashboardCharts";
import {
  appointmentStatusLabels,
  buildRecentDaysSeries,
  buildStatusChartData,
} from "@/features/dashboard/components/shared/dashboardUtils";

// Formats date time.
function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";
  return parsed.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Returns client dashboard data.
async function getClientDashboardData() {
  try {
    const response = await apiFetchServer<ApiItemSuccess<ClientDashboardData>>("/client-portal/dashboard?limit=8", {
      method: "GET",
    });
    return response.data;
  } catch {
    return null;
  }
}

// Renders the client dashboard component.
export default async function ClientDashboard({ client }: { client: ClientUser }) {
  const dashboard = await getClientDashboardData();

  const favorites = dashboard?.favorites || [];
  const appointments = dashboard?.appointments || [];
  const recommendations = dashboard?.recommended_properties || [];

  const stats = dashboard?.stats || {
    favorites_count: favorites.length,
    appointments_count: appointments.length,
    appointment_properties_count: new Set(
      appointments.map((appointment) => appointment.property_id).filter(Boolean),
    ).size,
    recommendations_count: recommendations.length,
  };

  const now = new Date();
  const upcomingAppointments = appointments
    .filter((appointment) => {
      if (appointment.status === "CANCELLED") return false;
      const when = new Date(appointment.start_time);
      if (Number.isNaN(when.getTime())) return false;
      return when >= now;
    })
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    .slice(0, 5);

  const statusCounts = appointments.reduce<Record<string, number>>((acc, appointment) => {
    acc[appointment.status] = (acc[appointment.status] || 0) + 1;
    return acc;
  }, {});

  const completedCount = statusCounts.COMPLETED || 0;
  const completionRate = stats.appointments_count > 0
    ? Math.round((completedCount / stats.appointments_count) * 100)
    : 0;

  const statusData: ChartDatum[] = buildStatusChartData(statusCounts);
  const trendData = buildRecentDaysSeries(appointments, 12);

  const visitsPerProperty = new Map<string, number>();
  for (const appointment of appointments) {
    const label = appointment.property?.title || "Property visit";
    visitsPerProperty.set(label, (visitsPerProperty.get(label) || 0) + 1);
  }

  const visitsPerPropertyData: ChartDatum[] = Array.from(visitsPerProperty.entries()).map(([label, value]) => ({
    label,
    value,
    color: "var(--brand-2)",
  }));

  const recommendationMixMap = new Map<string, number>();
  for (const property of recommendations) {
    const label = property.transaction_type === "RENT" ? "Rent listings" : "Sale listings";
    recommendationMixMap.set(label, (recommendationMixMap.get(label) || 0) + 1);
  }

  const recommendationMixData: ChartDatum[] = Array.from(recommendationMixMap.entries()).map(([label, value]) => ({
    label,
    value,
    color: label === "Rent listings" ? "var(--accent)" : "var(--brand)",
  }));

  return (
    <section className="space-y-6">
      <DashboardHero
        badgeIconClassName="fa-solid fa-house text-brand"
        badgeLabel="Client Workspace"
        title={`Welcome back, ${client.first_name}`}
        description="Track your favorites, monitor appointments, and jump back into property discovery from one place."
        actions={
          <>
            <Link
              href="/properties"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
            >
              Browse listings
            </Link>
            <Link
              href="/dashboard/profile"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90"
            >
              Profile
            </Link>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DashboardStatCard
          title="Favorites"
          value={stats.favorites_count}
          hint="Listings saved for later"
          iconClassName="fa-solid fa-heart"
        />
        <DashboardStatCard
          title="Appointments"
          value={stats.appointments_count}
          hint="Visits in your account"
          iconClassName="fa-solid fa-calendar-check"
        />
        <DashboardStatCard
          title="Visited Properties"
          value={stats.appointment_properties_count}
          hint="Unique properties booked"
          iconClassName="fa-solid fa-building"
        />
        <DashboardStatCard
          title="Recommendations"
          value={stats.recommendations_count}
          hint="Smart picks available now"
          iconClassName="fa-solid fa-star"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <DashboardLineChart
          title="Visit Activity (Last 12 Days)"
          subtitle="Daily appointment flow for your account."
          data={trendData}
        />
        <DashboardDonutChart
          title="Appointment Status Mix"
          subtitle={`Completion rate: ${completionRate}%`}
          data={statusData}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <DashboardRankedBars
          title="Most Visited Properties"
          subtitle="Properties where you spent the most visit activity."
          data={visitsPerPropertyData}
        />
        <DashboardRankedBars
          title="Recommendation Mix"
          subtitle="How current recommendations are split by transaction."
          data={recommendationMixData}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Upcoming appointments</h3>
              <p className="mt-1 text-sm text-muted">Your next confirmed or scheduled visits.</p>
            </div>
            <Link href="/dashboard/appointments" className="text-sm font-medium text-brand hover:underline">
              View all
            </Link>
          </div>

          {upcomingAppointments.length > 0 ? (
            <div className="mt-4 grid gap-3">
              {upcomingAppointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="rounded-xl border border-border bg-surface-2/50 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-foreground">{appointment.property?.title || "Property visit"}</p>
                    <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted">
                      {appointmentStatusLabels[appointment.status] || appointment.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{formatDateTime(appointment.start_time)}</p>
                  <p className="mt-1 text-sm text-muted">
                    Agent: {appointment.agent?.first_name || "Assigned"} {appointment.agent?.last_name || ""}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
              No upcoming visits yet. Explore properties and book your first visit.
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Recommended for you</h3>
              <p className="mt-1 text-sm text-muted">Suggestions based on your activity.</p>
            </div>
            <Link href="/properties" className="text-sm font-medium text-brand hover:underline">
              Discover
            </Link>
          </div>

          {recommendations.length > 0 ? (
            <div className="mt-4 grid gap-3">
              {recommendations.slice(0, 4).map((property) => (
                <Link
                  key={property.id}
                  href={`/properties/${property.id}`}
                  className="block rounded-xl border border-border bg-surface-2/50 px-4 py-3 transition hover:border-brand/30 hover:bg-surface-2"
                >
                  <p className="font-medium text-foreground">{property.title}</p>
                  <p className="mt-1 text-sm text-muted">{property.address || "Address available on listing"}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.1em] text-muted">
                    {property.transaction_type} / {property.type}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
              Recommendations will appear as you explore and save listings.
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
