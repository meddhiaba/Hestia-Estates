"use client";


import ExportButton from "./ExportButton";
import { buildCalendarAppointmentsQuery } from "@/features/appointments/calendar/appointments-query";
import type { CalendarView } from "@/features/appointments/calendar/types";

type AppointmentAgendaExportProps = {
  hasData: boolean;
  view: CalendarView;
  anchorDate: Date;
  agentId?: string;
  status?: string;
};

// Renders the appointment agenda export component.
export default function AppointmentAgendaExport({
  hasData,
  view,
  anchorDate,
  agentId,
  status,
}: AppointmentAgendaExportProps) {
  const query = buildCalendarAppointmentsQuery({
    view,
    anchorDate,
    agentId: agentId && agentId !== "all" ? agentId : undefined,
    status: status || undefined,
    page: 1,
    limit: 1000,
  });

  // Builds path.
  const buildPath = (format: "pdf" | "csv" | "xlsx") =>
    `/exports/appointments?format=${format}&${query}`;

  return (
    <section className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D9C8AA] bg-[#F7F1E7] text-[#5F725C]">
            <i className="fa-solid fa-download" aria-hidden="true" />
          </div>

          <div>
            <h3 className="text-base font-semibold text-foreground">
              Export current agenda
            </h3>
            <p className="mt-1 text-sm text-muted">
              Download the appointments currently shown in this agenda view.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#D9C8AA] bg-[#F7F1E7] px-3 py-1.5 text-xs font-medium text-[#5F725C]">
          <i className="fa-solid fa-circle-info h-3.5 w-3.5" aria-hidden="true" />
          {hasData
            ? "Current filters will be applied"
            : "No data available for current filters"}
        </div>
      </div>

      <div className="px-5 py-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <ExportButton
            format="pdf"
            path={buildPath("pdf")}
            fallbackFilename="appointments-export.pdf"
            disabled={!hasData}
          />

          <ExportButton
            format="csv"
            path={buildPath("csv")}
            fallbackFilename="appointments-export.csv"
            disabled={!hasData}
          />

          <ExportButton
            format="xlsx"
            path={buildPath("xlsx")}
            fallbackFilename="appointments-export.xlsx"
            disabled={!hasData}
          />
        </div>

        {!hasData ? (
          <p className="mt-4 text-sm text-muted">
            There are no appointments to export for the selected date range and filters.
          </p>
        ) : null}
      </div>
    </section>
  );
}