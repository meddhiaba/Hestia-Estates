"use client";

import { useState } from "react";
import type { AgentSummary } from "@/lib/models";
import { composeEmailHref } from "@/lib/email";

// Handles is missing.
function isMissing(value: unknown) {
  return value === null || value === undefined || value === "";
}

// Formats value.
function formatValue(value: unknown) {
  if (isMissing(value)) return "-";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

// Handles is email like.
function isEmailLike(value: unknown) {
  if (typeof value !== "string") return false;
  const normalized = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

const DAYS = [
  { label: "Mon", full: "Monday", value: 1 },
  { label: "Tue", full: "Tuesday", value: 2 },
  { label: "Wed", full: "Wednesday", value: 3 },
  { label: "Thu", full: "Thursday", value: 4 },
  { label: "Fri", full: "Friday", value: 5 },
  { label: "Sat", full: "Saturday", value: 6 },
  { label: "Sun", full: "Sunday", value: 0 },
];

/* ── Sub-components ─────────────────────────────────────────────── */

function MetaRow({ label, value }: { label: string; value: unknown }) {
  const missing = isMissing(value);
  const normalized = typeof value === "string" ? value.trim() : "";
  const renderAsEmail = !missing && isEmailLike(value);
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-3 last:border-b-0">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd
        className={`max-w-[60%] text-right text-sm font-semibold break-words ${
          missing ? "italic text-red-400" : "text-gray-900"
        }`}
      >
        {renderAsEmail ? (
          <a
            href={composeEmailHref({
              to: normalized,
              subject: "Agent profile contact",
              body: "Hello,\n\n",
              preferGmail: true,
            })}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            {normalized}
          </a>
        ) : (
          formatValue(value)
        )}
      </dd>
    </div>
  );
}

// Renders the section title component.
function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      {eyebrow ? (
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
          {eyebrow}
        </div>
      ) : null}
      <h3 className="text-lg font-semibold tracking-tight text-gray-900">{title}</h3>
      {description ? <p className="text-sm leading-6 text-gray-500">{description}</p> : null}
    </div>
  );
}

// Renders the verification item component.
function VerificationItem({
  label,
  status,
  detail,
}: {
  label: string;
  status: "ok" | "missing";
  detail?: string;
}) {
  const isOk = status === "ok";
  return (
    <div className="relative pl-10">
      <div
        className={`absolute left-0 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border text-sm font-bold ${
          isOk
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : "border-red-300 bg-red-50 text-red-600"
        }`}
      >
        {isOk ? "✓" : "×"}
      </div>
      <div className="space-y-0.5">
        <div className={`text-sm font-semibold ${isOk ? "text-gray-900" : "text-red-700"}`}>
          {label}
        </div>
        {detail ? <div className="text-sm text-gray-500">{detail}</div> : null}
      </div>
    </div>
  );
}

// Formats time.
function formatTime(value?: string | null) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

// Renders the working schedule component.
function WorkingSchedule({
  days,
  start,
  end,
}: {
  days?: number[] | null;
  start?: string | null;
  end?: string | null;
}) {
  const workingDays = days ?? [];

  const startTime = formatTime(start);
  const endTime = formatTime(end);

  const hasSchedule =
    workingDays.length > 0 && startTime && endTime;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500">
          Working Hours
        </span>

        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 shadow-sm">
            {startTime ?? "--:--"}
          </div>

          <span className="text-xs text-gray-400">→</span>

          <div className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 shadow-sm">
            {endTime ?? "--:--"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {DAYS.map((day) => {
          const isActive = workingDays.includes(day.value);

          return (
            <div
              key={day.value}
              className={`rounded-xl py-2.5 text-center border transition ${
                isActive
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-gray-50 border-gray-100 text-gray-400"
              }`}
            >
              <p className="text-xs font-semibold">{day.label}</p>
              <p className="mt-1 text-[10px]">
                {isActive ? "Open" : "Off"}
              </p>
            </div>
          );
        })}
      </div>

      {!hasSchedule && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
          ⚠ Incomplete schedule configuration
        </p>
      )}
    </div>
  );
}

/* ── Main Component ─────────────────────────────────────────────── */

export default function AgentDetailsCard({ agent }: { agent: AgentSummary }) {
  const [activeTab, setActiveTab] = useState<"overview" | "schedule" | "system">("overview");

  const missingChecks = [
    {
      key: "phone",
      label: "Phone number",
      status: agent.phone ? "ok" : "missing",
      detail: agent.phone ?? "No phone number provided",
    },
    {
      key: "calendar",
      label: "Google Calendar",
      status: agent.google_calendar_id ? "ok" : "missing",
      detail: agent.google_calendar_id
        ? "Calendar ID configured"
        : "Google Calendar not linked",
    },
    {
      key: "schedule",
      label: "Working schedule",
      status:
        agent.working_days && agent.working_hours_start && agent.working_hours_end
          ? "ok"
          : "missing",
      detail:
        agent.working_days && agent.working_hours_start && agent.working_hours_end
          ? `${formatTime(agent.working_hours_start)} – ${formatTime(agent.working_hours_end)}`
          : "Days or hours not configured",
    },
    {
      key: "timezone",
      label: "Timezone",
      status: agent.timezone ? "ok" : "missing",
      detail: agent.timezone ?? "Timezone not set",
    },
  ] as const;

  const missingCount = missingChecks.filter((c) => c.status === "missing").length;
  const profileComplete = missingCount === 0;

  const propertyCount = agent._count?.properties ?? 0;
  const appointmentCount = agent._count?.appointments ?? 0;

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "schedule", label: "Schedule" },
    { key: "system", label: "System" },
  ] as const;

  return (
    <section className="space-y-8">
      {missingCount > 0 && (
        <a
          href="#agent-health"
          className="flex items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900 transition hover:bg-amber-100"
        >
          <div>
            <div className="font-semibold">
              {missingCount} profile {missingCount > 1 ? "fields need" : "field needs"} attention
            </div>
            <div className="mt-1 text-amber-800">
              Click to jump to the data health section and review what is missing.
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800">
            Review
          </span>
        </a>
      )}

      <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white">
        <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_minmax(300px,0.7fr)]">

          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-gray-200 bg-gray-100 text-xl font-bold text-gray-600">
                {agent.first_name?.[0]}
                {agent.last_name?.[0]}
              </div>
              <div className="min-w-0">
                <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
                  {agent.first_name} {agent.last_name}
                </h2>
                <p className="text-sm text-gray-500">
                  {agent.email ? (
                    <a
                      href={composeEmailHref({
                        to: agent.email,
                        subject: `Agent profile: ${agent.first_name} ${agent.last_name}`,
                        body: `Hello ${agent.first_name},\n\n`,
                        preferGmail: true,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline"
                    >
                      {agent.email}
                    </a>
                  ) : (
                    "-"
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
              <div className="grid grid-cols-2 divide-x divide-gray-100">
                <div className="pr-5 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Properties
                  </div>
                  <div className="mt-1 text-3xl font-semibold tracking-tight text-gray-900">
                    {propertyCount}
                  </div>
                </div>
                <div className="pl-5 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Appointments
                  </div>
                  <div className="mt-1 text-3xl font-semibold tracking-tight text-gray-900">
                    {appointmentCount}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div
                className={`rounded-2xl border px-4 py-3 ${
                  profileComplete
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Profile Status
                </div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    profileComplete ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {profileComplete ? "Complete" : "Incomplete"}
                </div>
              </div>

              <div
                className={`rounded-2xl border px-4 py-3 ${
                  agent.status === "ACTIVE"
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-gray-200 bg-gray-50"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Account Status
                </div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    agent.status === "ACTIVE" ? "text-emerald-700" : "text-gray-600"
                  }`}
                >
                  {agent.status ?? "Unknown"}
                </div>
              </div>

              <div
                className={`rounded-2xl border px-4 py-3 ${
                  agent.google_calendar_id
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Calendar
                </div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    agent.google_calendar_id ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {agent.google_calendar_id ? "Linked" : "Not linked"}
                </div>
              </div>

              <div
                className={`rounded-2xl border px-4 py-3 ${
                  agent.working_days?.length
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Schedule
                </div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    agent.working_days?.length ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {agent.working_days?.length
                    ? `${agent.working_days.length} day${agent.working_days.length > 1 ? "s" : ""} set`
                    : "Not configured"}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 bg-gray-50 xl:border-l xl:border-t-0">
            <div className="flex border-b border-gray-200 bg-white">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-1 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] transition ${
                    activeTab === tab.key
                      ? "border-b-2 border-gray-900 text-gray-900"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5">
              {activeTab === "overview" && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 mb-3">
                    Contact Info
                  </div>
                  <dl>
                    <MetaRow label="Full Name" value={`${agent.first_name} ${agent.last_name}`} />
                    <MetaRow label="Email" value={agent.email} />
                    <MetaRow label="Phone" value={agent.phone} />
                    <MetaRow label="Timezone" value={agent.timezone} />
                    <MetaRow label="Status" value={agent.status} />
                  </dl>
                </div>
              )}

              {activeTab === "schedule" && (
                <WorkingSchedule
                  days={agent.working_days}
                  start={agent.working_hours_start}
                  end={agent.working_hours_end}
                />
              )}

              {activeTab === "system" && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 mb-3">
                    Integrations
                  </div>
                  <dl>
                    <MetaRow label="Google Calendar ID under" value={agent.google_calendar_id} />
                  </dl>
                  <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 mb-2">
                      Activity
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Listings managed</span>
                      <span className="font-semibold text-gray-900">{propertyCount}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm mt-2">
                      <span className="text-gray-500">Total appointments</span>
                      <span className="font-semibold text-gray-900">{appointmentCount}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">

        <div className="space-y-6">
          <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
            <SectionTitle
              eyebrow="Overview"
              title="Agent overview"
              description="All profile fields grouped for quick administrative review."
            />

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                <div className="text-sm font-semibold text-gray-900">Contact</div>
                <dl className="mt-3">
                  <MetaRow label="First Name" value={agent.first_name} />
                  <MetaRow label="Last Name" value={agent.last_name} />
                  <MetaRow label="Email" value={agent.email} />
                  <MetaRow label="Phone" value={agent.phone} />
                </dl>
              </div>

              <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                <div className="text-sm font-semibold text-gray-900">Configuration</div>
                <dl className="mt-3">
                  <MetaRow label="Timezone" value={agent.timezone} />
                  <MetaRow label="Status" value={agent.status} />
                  <MetaRow label="Google Calendar ID under" value={agent.google_calendar_id} />
                </dl>
              </div>

              <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5 xl:col-span-2">
                <div className="text-sm font-semibold text-gray-900 mb-4">Working Schedule</div>
                <WorkingSchedule
                  days={agent.working_days}
                  start={agent.working_hours_start}
                  end={agent.working_hours_end}
                />
              </div>
            </div>
          </div>

          {/* Activity summary */}
          {/* <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
            <SectionTitle
              eyebrow="Activity"
              title="Agent activity"
              description="A quick count of listings and bookings associated with this agent."
            />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Properties Managed
                </div>
                <div className="mt-3 text-4xl font-semibold tracking-tight text-gray-900">
                  {propertyCount}
                </div>
                <div className="mt-1 text-sm text-gray-500">listings assigned</div>
              </div>
              <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Appointments
                </div>
                <div className="mt-3 text-4xl font-semibold tracking-tight text-gray-900">
                  {appointmentCount}
                </div>
                <div className="mt-1 text-sm text-gray-500">total bookings</div>
              </div>
            </div>
          </div> */}
        </div>

        {/* RIGHT: sticky sidebar */}
        <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">

          {/* Quick profile summary */}
          {/* <div className="rounded-[28px] border border-gray-200 bg-white overflow-hidden">
            <div className="border-b border-gray-200 px-6 py-5">
              <SectionTitle
                eyebrow="Agent"
                title="Profile summary"
                description="Key identity and status information at a glance."
              />
            </div>
            <div className="px-6 py-5 space-y-1">
              <dl>
                <MetaRow label="Name" value={`${agent.first_name} ${agent.last_name}`} />
                <MetaRow label="Email" value={agent.email} />
                <MetaRow label="Phone" value={agent.phone} />
                <MetaRow label="Timezone" value={agent.timezone} />
                <MetaRow label="Status" value={agent.status} />
              </dl>
            </div>
          </div> */}

          {/* Data health / verification queue */}
          <div id="agent-health" className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
            <SectionTitle
              eyebrow="Data Health"
              title="Profile checklist"
              description="A quick check of the most important agent profile fields."
            />

            <div className="mt-6 space-y-6">
              {missingChecks.map((check, i) => (
                <div key={check.key} className="relative pl-5">
                  {i < missingChecks.length - 1 && (
                    <div className="absolute left-[11px] top-6 bottom-[-8px] w-px bg-gray-200" />
                  )}
                  <VerificationItem
                    label={check.label}
                    status={check.status}
                    detail={check.detail}
                  />
                </div>
              ))}

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Missing fields
                </div>
                <div className="mt-3 space-y-2">
                  {missingCount === 0 ? (
                    <div className="text-sm font-medium text-emerald-700">
                      All required profile fields are present.
                    </div>
                  ) : (
                    missingChecks
                      .filter((c) => c.status === "missing")
                      .map((c) => (
                        <div
                          key={c.key}
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                        >
                          <span className="font-semibold">{c.label}:</span> {c.detail}
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}


// potential styles of components 
/*

//agent worspace
<div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_360px]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white">
            <div className="border-b border-gray-200 px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <SectionTitle
                  eyebrow="Agent Workspace"
                  title="Overview, schedule, and system"
                  description="The main review space for core profile information and working availability."
                />

                <div className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-1">
                  {tabs.map((tab) => {
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                          isActive
                            ? "bg-white text-gray-900 shadow-sm"
                            : "text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-6">
              {activeTab === "overview" && (
                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="rounded-3xl border border-gray-200 bg-gray-50 p-6">
                    <div className="text-base font-semibold text-gray-900">Identity</div>
                    <dl className="mt-4">
                      <MetaRow label="First Name" value={agent.first_name} />
                      <MetaRow label="Last Name" value={agent.last_name} />
                      <MetaRow label="Status" value={agent.status} />
                      <MetaRow label="Timezone" value={agent.timezone} />
                    </dl>
                  </div>

                  <div className="rounded-3xl border border-gray-200 bg-gray-50 p-6">
                    <div className="text-base font-semibold text-gray-900">Contact</div>
                    <dl className="mt-4">
                      <MetaRow label="Email" value={agent.email} />
                      <MetaRow label="Phone" value={agent.phone} />
                      <MetaRow label="Properties Count" value={propertyCount} />
                      <MetaRow label="Appointments Count" value={appointmentCount} />
                    </dl>
                  </div>
                </div>
              )}

              {activeTab === "schedule" && (
                <div className="space-y-6">
                  <ScheduleClock
                    start={agent.working_hours_start}
                    end={agent.working_hours_end}
                  />

                  <WorkingDaysGrid days={agent.working_days} />

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <InfoCard label="Timezone" value={agent.timezone} />
                    <InfoCard label="Working Days" value={agent.working_days} />
                    <InfoCard
                      label="Hours Window"
                      value={
                        agent.working_hours_start && agent.working_hours_end
                          ? `${formatTime(agent.working_hours_start)} → ${formatTime(agent.working_hours_end)}`
                          : "-"
                      }
                    />
                  </div>
                </div>
              )}

              {activeTab === "system" && (
                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="rounded-3xl border border-gray-200 bg-gray-50 p-6">
                    <div className="text-base font-semibold text-gray-900">Profile state</div>
                    <dl className="mt-4">
                      <MetaRow label="Status" value={agent.status} />
                      <MetaRow label="Timezone" value={agent.timezone} />
                      <MetaRow label="Phone" value={agent.phone} />
                    </dl>
                  </div>

                  <div className="rounded-3xl border border-gray-200 bg-white p-6">
                    <div className="text-base font-semibold text-gray-900">Admin signals</div>
                    <div className="mt-4 grid gap-3">
                      <SummaryPill
                        label="Communication readiness"
                        value={communicationReady ? "Ready" : "Incomplete"}
                        hint={communicationReady ? "Email and phone available" : "Missing contact detail"}
                        tone={communicationReady ? "success" : "warning"}
                      />
                      <SummaryPill
                        label="Scheduling readiness"
                        value={scheduleReady ? "Ready" : "Incomplete"}
                        hint={
                          scheduleReady
                            ? "Timezone, days, and hours available"
                            : "Timezone, days, or hours missing"
                        }
                        tone={scheduleReady ? "success" : "warning"}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        
      </div>

//data profile check list
<aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <div
            id="profile-checklist"
            className="rounded-[28px] border border-gray-200 bg-white px-6 py-6"
          >
            <SectionTitle
              eyebrow="Profile Checklist"
              title="Data health"
              description="A compact verification queue for the most important profile settings."
            />

            <div className="mt-6 space-y-6">
              {missingChecks.map((item, index) => (
                <div key={item.key} className="relative pl-5">
                  {index < missingChecks.length - 1 ? (
                    <div className="absolute bottom-[-8px] left-[11px] top-6 w-px bg-gray-200" />
                  ) : null}
                  <VerificationItem
                    label={item.label}
                    status={item.status}
                    detail={item.detail}
                  />
                </div>
              ))}

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Completion score
                </div>
                <div className="mt-2 text-2xl font-semibold text-gray-900">
                  {completion.percentage}%
                </div>
                <div className="mt-1 text-sm leading-6 text-gray-500">
                  {completion.completed} of {completion.total} key profile settings completed.
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
            <SectionTitle
              eyebrow="Admin Notes"
              title="Reserved future space"
              description="Room for future internal notes, moderation comments, or profile review actions."
            />

            <div className="mt-5 rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-sm leading-6 text-gray-500">
              This panel intentionally stays light and avoids repeating profile fields.
            </div>
          </div>
        </aside>
*/
