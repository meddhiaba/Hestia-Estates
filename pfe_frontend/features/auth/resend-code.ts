import { apiFetchClient } from "@/lib/api/client";

export type ResendCodeFlow = "REGISTER" | "LOGIN" | "GOOGLE";

export type ResendCodeResponse = {
  success?: boolean;
  message?: string;
  data?: {
    verification_required?: boolean;
    phone_required?: boolean;
    email?: string;
    resend_after_seconds?: number;
    verification_code_debug?: string;
  };
};

// Handles resend verification code.
export async function resendVerificationCode(payload: Record<string, unknown>) {
  return apiFetchClient<ResendCodeResponse>("/auth/resend-code", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
