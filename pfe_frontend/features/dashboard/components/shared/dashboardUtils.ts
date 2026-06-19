import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { Appointment } from "@/lib/models";
import type { ChartDatum } from "@/features/dashboard/components/shared/DashboardCharts";

export const appointmentStatusLabels: Record<string, string> = {
  SCHEDULED: "Scheduled",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const appointmentStatusColors: Record<string, string> = {
  SCHEDULED: "var(--brand)",
  CONFIRMED: "var(--accent)",
  COMPLETED: "var(--brand-2)",
  CANCELLED: "var(--muted)",
};

// Handles date key from iso.
export function dateKeyFromIso(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

// Handles label from date key.
export function labelFromDateKey(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Builds recent days series.
export function buildRecentDaysSeries(appointments: Appointment[], days: number): ChartDatum[] {
  const counts = new Map<string, number>();

  for (const appointment of appointments) {
    const key = dateKeyFromIso(appointment.start_time);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const series: ChartDatum[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - index);
    const key = date.toISOString().slice(0, 10);

    series.push({
      label: labelFromDateKey(key),
      value: counts.get(key) || 0,
      color: "var(--brand)",
    });
  }

  return series;
}

// Builds status chart data.
export function buildStatusChartData(statusCounts: Record<string, number>): ChartDatum[] {
  return Object.entries(statusCounts).map(([status, value]) => ({
    label: appointmentStatusLabels[status] || status,
    value,
    color: appointmentStatusColors[status] || "var(--brand)",
  }));
}

export async function safeList<T>(path: string): Promise<ApiListSuccess<T> | null> {
  try {
    return await apiFetchServer<ApiListSuccess<T>>(path, { method: "GET" });
  } catch {
    return null;
  }
}
