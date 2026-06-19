"use client";

import { useMemo, useState } from "react";
import { toDisplayError } from "@/lib/api/error-display";
import { downloadFileFromApi } from "@/lib/export/downloadFile";

type ExportFormat = "pdf" | "csv" | "xlsx";

type ExportButtonProps = {
  format: ExportFormat;
  path: string;
  fallbackFilename: string;
  disabled?: boolean;
};

const FORMAT_CONFIG: Record<
  ExportFormat,
  {
    label: string;
    iconClass: string;
    accentClass: string;
    softClass: string;
    hoverClass: string;
  }
> = {
  pdf: {
    label: "PDF",
    iconClass: "fa-solid fa-file-pdf",
    accentClass:"border-rose-200 bg-rose-50 text-rose-700",
    softClass:"shadow-[0_8px_24px_rgba(244,63,94,0.10)]",
    hoverClass:"hover:border-rose-300 hover:bg-rose-100/80",
  },
  csv: {
    label: "CSV",
    iconClass: "fa-solid fa-file-csv",
    accentClass:"border-amber-200 bg-amber-50 text-amber-700",
    softClass:"shadow-[0_8px_24px_rgba(245,158,11,0.10)]",
    hoverClass:"hover:border-amber-300 hover:bg-amber-100/80",
  },
  xlsx: {
    label: "Excel",
    iconClass: "fa-solid fa-file-excel",
    accentClass:"border-emerald-200 bg-emerald-50 text-emerald-700",
    softClass:"shadow-[0_8px_24px_rgba(16,185,129,0.10)]",
    hoverClass:"hover:border-emerald-300 hover:bg-emerald-100/80",
  },
};

// Renders the export button component.
export default function ExportButton({
  format,
  path,
  fallbackFilename,
  disabled = false,
}: ExportButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config = useMemo(() => FORMAT_CONFIG[format], [format]);

  // Handles click.
  async function handleClick() {
    if (disabled || isLoading) return;

    try {
      setIsLoading(true);
      setError(null);
      await downloadFileFromApi(path, fallbackFilename);
    } 
    catch (err) {
      const display = toDisplayError(err, "We could not prepare this export right now. Please try again.", {
        context: "ExportButton.handleClick",
      });
      setError(display.message);
    } 
    finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || isLoading}
        className={[
          "group relative inline-flex min-w-[132px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#6B7A64]/30",
          "active:scale-[0.98]",
          disabled
            ? "cursor-not-allowed border-border bg-muted/40 text-muted opacity-60 shadow-none"
            : `${config.accentClass} ${config.softClass} ${config.hoverClass}`,
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <div
            className={[
              "flex h-10 w-10 items-center justify-center rounded-xl border bg-white/70 transition-transform duration-200",
              !disabled ? "group-hover:scale-105" : "",
              format === "pdf" ? "border-rose-200" : "",
              format === "csv" ? "border-amber-200" : "",
              format === "xlsx" ? "border-emerald-200" : "",
            ].join(" ")}
          >
            {isLoading ? (
              <i className="fa-solid fa-spinner fa-spin text-sm" aria-hidden="true" />
            ) : (
              <i className={`${config.iconClass} text-sm`} aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-none">
              {config.label}
            </span>
            <span className="mt-1 text-xs opacity-80">
              {isLoading ? "Preparing file..." : "Download export"}
            </span>
          </div>
        </div>

        <div
          className={[
            "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]",
            "border bg-white/70",
            format === "pdf" ? "border-rose-200 text-rose-700" : "",
            format === "csv" ? "border-amber-200 text-amber-700" : "",
            format === "xlsx" ? "border-emerald-200 text-emerald-700" : "",
            disabled ? "border-border text-muted" : "",
          ].join(" ")}
        >
          {config.label}
        </div>
      </button>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
