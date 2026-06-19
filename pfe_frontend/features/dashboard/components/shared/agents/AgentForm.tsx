"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import VisibilityToggleButton from "@/features/auth/components/VisibilityToggleButton";
import ApiErrorAlert from "@/components/common/ApiErrorAlert";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError, type DisplayError } from "@/lib/api/error-display";
import type { AgentStatus, AgentSummary } from "@/lib/models";

const AGENT_STATUSES: AgentStatus[] = ["ACTIVE", "SUSPENDED"];

const WORKING_DAY_OPTIONS = [
  { label: "Monday", value: 1 },
  { label: "Tuesday", value: 2 },
  { label: "Wednesday", value: 3 },
  { label: "Thursday", value: 4 },
  { label: "Friday", value: 5 },
  { label: "Saturday", value: 6 },
  { label: "Sunday", value: 0 },
];

type AgentFormMode = "create" | "edit";
const AGENT_CREATE_DRAFT_KEY = "dashboard:agent-create:draft:v1";

type AgentCreateDraft = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  status: AgentStatus;
  timezone: string;
  google_calendar_id: string;
  working_hours_start: string;
  working_hours_end: string;
  working_days: number[];
  password: string;
};

// Handles as string.
function asString(value: string | null | undefined) {
  return value ?? "";
}

// Handles to time input value.
function toTimeInputValue(value?: string | null) {
  if (!value) return "";

  // already in HH:MM or HH:MM:SS format
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    return value.slice(0, 5);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

// Renders the agent form component.
export default function AgentForm({
  mode,
  agent,
}: {
  mode: AgentFormMode;
  agent?: AgentSummary;
}) {
  const router = useRouter();

  const [firstName, setFirstName] = useState(agent?.first_name ?? "");
  const [lastName, setLastName] = useState(agent?.last_name ?? "");
  const [email, setEmail] = useState(agent?.email ?? "");
  const [phone, setPhone] = useState(asString(agent?.phone));
  const [status, setStatus] = useState<AgentStatus>(agent?.status ?? "ACTIVE");
  const [timezone, setTimezone] = useState(asString(agent?.timezone));
  const [googleCalendarId, setGoogleCalendarId] = useState(
    asString(agent?.google_calendar_id),
  );
  const [workingHoursStart, setWorkingHoursStart] = useState(
    toTimeInputValue(agent?.working_hours_start),
  );
  const [workingHoursEnd, setWorkingHoursEnd] = useState(
    toTimeInputValue(agent?.working_hours_end),
  );
  const [workingDays, setWorkingDays] = useState<number[]>(
    agent?.working_days ?? [],
  );

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const [draftReady, setDraftReady] = useState(mode !== "create");

  const canSubmit = useMemo(() => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || loading) {
      return false;
    }

    if (mode === "create" && !password.trim()) {
      return false;
    }

    return true;
  }, [firstName, lastName, email, password, loading, mode]);

  // Handles toggle working day.
  function toggleWorkingDay(value: number) {
    setWorkingDays((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value].sort((a, b) => a - b),
    );
  }

  // Handles clear create draft.
  function clearCreateDraft() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(AGENT_CREATE_DRAFT_KEY);
  }

  useEffect(() => {
    if (mode !== "create") return;

    try {
      const raw = window.localStorage.getItem(AGENT_CREATE_DRAFT_KEY);
      if (!raw) {
        setDraftReady(true);
        return;
      }

      const draft = JSON.parse(raw) as Partial<AgentCreateDraft>;

      setFirstName(typeof draft.first_name === "string" ? draft.first_name : "");
      setLastName(typeof draft.last_name === "string" ? draft.last_name : "");
      setEmail(typeof draft.email === "string" ? draft.email : "");
      setPhone(typeof draft.phone === "string" ? draft.phone : "");
      setStatus(draft.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
      setTimezone(typeof draft.timezone === "string" ? draft.timezone : "");
      setGoogleCalendarId(
        typeof draft.google_calendar_id === "string" ? draft.google_calendar_id : "",
      );
      setWorkingHoursStart(
        typeof draft.working_hours_start === "string" ? draft.working_hours_start : "",
      );
      setWorkingHoursEnd(
        typeof draft.working_hours_end === "string" ? draft.working_hours_end : "",
      );
      setWorkingDays(
        Array.isArray(draft.working_days)
          ? draft.working_days.filter((day): day is number => typeof day === "number")
          : [],
      );
      setPassword(typeof draft.password === "string" ? draft.password : "");
    } catch {
      window.localStorage.removeItem(AGENT_CREATE_DRAFT_KEY);
    } finally {
      setDraftReady(true);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== "create" || !draftReady) return;

    const draft: AgentCreateDraft = {
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      status,
      timezone,
      google_calendar_id: googleCalendarId,
      working_hours_start: workingHoursStart,
      working_hours_end: workingHoursEnd,
      working_days: workingDays,
      password,
    };

    window.localStorage.setItem(AGENT_CREATE_DRAFT_KEY, JSON.stringify(draft));
  }, [
    mode,
    draftReady,
    firstName,
    lastName,
    email,
    phone,
    status,
    timezone,
    googleCalendarId,
    workingHoursStart,
    workingHoursEnd,
    workingDays,
    password,
  ]);

  // Handles on submit.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetchClient(
        mode === "create" ? "/agents" : `/agents/${agent?.id}`,
        {
          method: mode === "create" ? "POST" : "PUT",
          body: JSON.stringify({
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            status,
            timezone: timezone.trim() || null,
            google_calendar_id: googleCalendarId.trim() || null,
            working_days: workingDays,
            working_hours_start: workingHoursStart.trim() || null,
            working_hours_end: workingHoursEnd.trim() || null,
            ...(password.trim() ? { password: password.trim() } : {}),
          }),
        },
      );

      if (mode === "create") {
        clearCreateDraft();
      }

      router.push("/dashboard/agents");
      router.refresh();
    } catch (err) {
      setError(toDisplayError(err, "Unable to save agent."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <InputField
          label="First Name"
          value={firstName}
          onChange={setFirstName}
          required
        />
        <InputField
          label="Last Name"
          value={lastName}
          onChange={setLastName}
          required
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <InputField
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          required
        />
        <InputField label="Phone" value={phone} onChange={setPhone} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Status</span>
          <select
            className="h-11 rounded-xl border border-gray-300 px-3"
            value={status}
            onChange={(e) => setStatus(e.target.value as AgentStatus)}
          >
            {AGENT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <InputField
          label="Timezone"
          value={timezone}
          onChange={setTimezone}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <InputField
          label="Google Calendar ID"
          value={googleCalendarId}
          onChange={setGoogleCalendarId}
        />
        <label className="grid gap-2 text-sm">
          <span className="font-medium">{mode === "create" ? "Password" : "New Password"}</span>
          <div className="relative">
            <input
              className="h-11 w-full rounded-xl border border-gray-300 px-3 pr-20"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={mode === "create"}
            />
            <VisibilityToggleButton
              visible={showPassword}
              onToggle={() => setShowPassword((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <InputField
          label="Working Hours Start"
          type="time"
          value={workingHoursStart}
          onChange={setWorkingHoursStart}
        />
        <InputField
          label="Working Hours End"
          type="time"
          value={workingHoursEnd}
          onChange={setWorkingHoursEnd}
        />
      </div>

      <div className="grid gap-2 text-sm">
        <span className="font-medium">Working Days</span>
        <div className="flex flex-wrap gap-3">
          {WORKING_DAY_OPTIONS.map((day) => {
            const checked = workingDays.includes(day.value);

            return (
              <label
                key={day.value}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleWorkingDay(day.value)}
                />
                <span>{day.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {error ? (
        <ApiErrorAlert error={error} className="rounded-xl" />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {mode === "create" ? (
          <button
            type="button"
            onClick={clearCreateDraft}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Clear draft
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Saving..." : mode === "create" ? "Create Agent" : "Update Agent"}
        </button>
      </div>
    </form>
  );
}

// Renders the input field component.
function InputField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="font-medium">{label}</span>
      <input
        className="h-11 rounded-xl border border-gray-300 px-3"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
    </label>
  );
}
