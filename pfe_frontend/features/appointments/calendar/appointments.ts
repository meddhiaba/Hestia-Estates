import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { Appointment } from "@/lib/models";
import {
  buildCalendarAppointmentsQuery,
  type GetCalendarAppointmentsParams,
} from "@/features/appointments/calendar/appointments-query";

// Returns calendar appointments.
export async function getCalendarAppointments(params: GetCalendarAppointmentsParams) {
  const query = buildCalendarAppointmentsQuery(params);
  const authContext = params.clientId ? "client" : "staff";
  return apiFetchServer<ApiListSuccess<Appointment>>(`/appointments?${query}`, {
    method: "GET",
    authContext,
  });
}
