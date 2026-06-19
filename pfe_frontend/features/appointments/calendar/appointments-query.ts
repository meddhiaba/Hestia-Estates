import type { CalendarView } from "@/features/appointments/calendar/types";
import { getRangeForView } from "@/features/appointments/calendar/utils";

export type GetCalendarAppointmentsParams = {
  view: CalendarView;
  anchorDate: Date;
  agentId?: string;
  clientId?: string;
  status?: string;
  page?: number;
  limit?: number;
};

// Builds calendar appointments query.
export function buildCalendarAppointmentsQuery({
  view,
  anchorDate,
  agentId,
  clientId,
  status,
  page = 1,
  limit = 200,
}: GetCalendarAppointmentsParams) {
  const range = getRangeForView(view, anchorDate);

  const query = new URLSearchParams({
    from_date: range.start.toISOString(),
    to_date: range.end.toISOString(),
    page: String(page),
    limit: String(limit),
  });

  if (agentId) query.set("agent_id", agentId);
  if (clientId) query.set("client_id", clientId);
  if (status) query.set("status", status);

  return query.toString();
}