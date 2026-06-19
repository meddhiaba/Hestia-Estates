import { apiFetchClient } from "@/lib/api/client";
import type { Appointment } from "@/lib/models";

export type CancelAppointmentResponse = {
  success: boolean;
  message?: string;
  data?: Appointment;
  sideEffects?: {
    ok: boolean;
    skipped?: boolean;
    status?: number | null;
    reason?: string | null;
    error?: string | null;
  } | null;
};

export type CompleteAppointmentResponse = {
  success: boolean;
  message?: string;
  data?: Appointment;
};

// Handles cancel appointment.
export async function cancelAppointment(appointmentId: string) {
  if (!appointmentId) throw new Error("Missing appointment id");

  return apiFetchClient<CancelAppointmentResponse>(
    `/appointments/${appointmentId}/cancel`,
    { method: "PATCH" },
  );
}

// Handles complete appointment.
export async function completeAppointment(appointmentId: string, notes?: string | null) {
  if (!appointmentId) throw new Error("Missing appointment id");

  return apiFetchClient<CompleteAppointmentResponse>(
    `/appointments/${appointmentId}/complete`,
    {
      method: "PATCH",
      body: JSON.stringify({
        notes: notes ?? null,
      }),
    },
  );
}
