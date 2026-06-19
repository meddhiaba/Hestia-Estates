import type { Appointment, AppointmentStatus } from "@/lib/models";

export type CalendarView = "month" | "week" | "day" | "agenda";
export type CalendarLayout = "combined" | "grouped";

export type CalendarAppointmentItem = {
  id: Appointment["id"];
  start: Appointment["start_time"];
  end: Appointment["end_time"];
  status: AppointmentStatus;
  notes?: string | null;
  client_note?: string | null;
  agent_note?: string | null;

  agentId: string;
  agentName: string;

  clientId: string;
  clientName: string;

  propertyId: string;
  propertyTitle: string;

  questionnaire_id?: string | null;
  questionnaire_submission_id?: string | null;

  raw: Appointment;
};

export type CalendarRange = {
  start: Date;
  end: Date;
};
