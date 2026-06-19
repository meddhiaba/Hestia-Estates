"use client";

import LogoutActionButton from "@/features/dashboard/components/shared/actions/LogoutActionButton";

// Renders the logout button component.
export default function LogoutButton() {
  return (
    <LogoutActionButton
      endpoint="/staff/auth/logout"
      redirectTo="/auth/staff-login"
      redirectMode="replace"
    />
  );
}
