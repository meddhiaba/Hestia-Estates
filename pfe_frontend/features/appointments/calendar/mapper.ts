import type { Appointment } from "@/lib/models";
import type { CalendarAppointmentItem } from "./types";

// Handles full name.
function fullName(firstName?: string, lastName?: string) {
  return [firstName, lastName].filter(Boolean).join(" ").trim();
}

// Maps appointment to calendar item.
export function mapAppointmentToCalendarItem(
  appointment: Appointment,
): CalendarAppointmentItem {
  const agentName =
    fullName(appointment.agent?.first_name, appointment.agent?.last_name) ||
    "Unknown agent";

  const clientName =
    fullName(appointment.client?.first_name, appointment.client?.last_name) ||
    "Unknown client";

  return {
    id: appointment.id,
    start: appointment.start_time,
    end: appointment.end_time,
    status: appointment.status,
    notes: appointment.client_note ?? appointment.notes ?? null,
    client_note: appointment.client_note ?? appointment.notes ?? null,
    agent_note: appointment.agent_note ?? null,

    agentId: appointment.agent_id,
    agentName,

    clientId: appointment.client_id,
    clientName,

    propertyId: appointment.property_id,
    propertyTitle: appointment.property?.title || "Untitled property",

    // The backend returns these as flat top-level fields, not nested arrays.
    questionnaire_id: appointment.questionnaire_id ?? null,
    questionnaire_submission_id: appointment.questionnaire_submission_id ?? null,

    raw: appointment,
  };
}
