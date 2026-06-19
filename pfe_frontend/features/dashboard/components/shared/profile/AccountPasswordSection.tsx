"use client";

import { useMemo, useState } from "react";

import ApiErrorAlert from "@/components/common/ApiErrorAlert";
import PasswordValidationChecklist from "@/features/auth/components/PasswordValidationChecklist";
import VisibilityToggleButton from "@/features/auth/components/VisibilityToggleButton";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";

type PasswordState = {
  current_password: string;
  new_password: string;
  confirm_password: string;
};

type AccountPasswordSectionProps = {
  endpoint: string;
  description: string;
  successMessage: string;
};

type PasswordFieldProps = {
  label: string;
  visible: boolean;
  value: string;
  onChange: (value: string) => void;
  onToggle: () => void;
};

// Renders the password field component.
function PasswordField({
  label,
  visible,
  value,
  onChange,
  onToggle,
}: PasswordFieldProps) {
  return (
    <label className="grid min-w-0 max-w-full gap-1">
      <span className="text-sm text-muted">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <input
          required
          minLength={8}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3"
        />
        <VisibilityToggleButton
          visible={visible}
          onToggle={onToggle}
          className="shrink-0 whitespace-nowrap"
        />
      </div>
    </label>
  );
}

// Renders the account password section component.
export default function AccountPasswordSection({
  endpoint,
  description,
  successMessage,
}: AccountPasswordSectionProps) {
  const [password, setPassword] = useState<PasswordState>({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null>(null);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const canSubmitPassword = useMemo(() => {
    return (
      password.current_password.trim().length >= 8
      && password.new_password.trim().length >= 8
      && password.new_password === password.confirm_password
    );
  }, [password]);

  // Submits password.
  async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordLoading(true);
    setPasswordStatus(null);

    if (password.new_password !== password.confirm_password) {
      setPasswordStatus({ type: "error", message: "New password and confirmation do not match." });
      setPasswordLoading(false);
      return;
    }

    try {
      const response = await apiFetchClient<{ success: true; message?: string }>(endpoint, {
        method: "POST",
        body: JSON.stringify({
          current_password: password.current_password,
          new_password: password.new_password,
        }),
      });

      setPassword({
        current_password: "",
        new_password: "",
        confirm_password: "",
      });
      setPasswordStatus({ type: "success", message: response?.message || successMessage });
    } catch (error) {
      const display = toDisplayError(error, "Unable to change password.");
      setPasswordStatus({
        type: "error",
        message: display.message,
        details: display.details,
      });
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <article className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-foreground">Password</h3>
      <p className="mt-1 text-sm text-muted">{description}</p>

      <form className="mt-4 grid max-w-full gap-3" onSubmit={submitPassword}>
        <PasswordField
          label="Current password"
          visible={showCurrentPassword}
          value={password.current_password}
          onChange={(value) => setPassword((prev) => ({ ...prev, current_password: value }))}
          onToggle={() => setShowCurrentPassword((current) => !current)}
        />

        <PasswordField
          label="New password"
          visible={showNewPassword}
          value={password.new_password}
          onChange={(value) => setPassword((prev) => ({ ...prev, new_password: value }))}
          onToggle={() => setShowNewPassword((current) => !current)}
        />

        <PasswordField
          label="Confirm new password"
          visible={showConfirmPassword}
          value={password.confirm_password}
          onChange={(value) => setPassword((prev) => ({ ...prev, confirm_password: value }))}
          onToggle={() => setShowConfirmPassword((current) => !current)}
        />

        <PasswordValidationChecklist password={password.new_password} confirmPassword={password.confirm_password} />

        {passwordStatus ? (
          passwordStatus.type === "success" ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
            >
              {passwordStatus.message}
            </div>
          ) : (
            <ApiErrorAlert
              error={{ message: passwordStatus.message, details: passwordStatus.details || [] }}
              className="rounded-xl"
            />
          )
        ) : null}

        <button
          type="submit"
          disabled={passwordLoading || !canSubmitPassword}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand-2 px-4 text-sm font-semibold text-white transition hover:bg-brand-2/90 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {passwordLoading ? "Updating..." : "Change password"}
        </button>
      </form>
    </article>
  );
}
