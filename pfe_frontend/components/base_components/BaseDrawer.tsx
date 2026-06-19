"use client";

import { useEffect, useRef } from "react";

interface Step {
  number: number;
  label: string;
  done?: boolean;
  active?: boolean;
}

interface BaseDrawerProps {
  open: boolean;
  onClose: () => void;

  title: string;
  subtitle?: string;
  badge?: string;

  steps?: Step[];

  loading?: boolean;
  error?: string | null;

  children: React.ReactNode;
  footer?: React.ReactNode;
}

// Renders the base drawer component.
export default function BaseDrawer({
  open,
  onClose,
  title,
  subtitle,
  badge,
  steps,
  loading,
  error,
  children,
  footer,
}: BaseDrawerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Lock scroll
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // ESC close
  useEffect(() => {
    if (!open) return;
    // Handles handler.
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Drawer */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[28px] bg-white shadow-2xl transition-transform duration-300 sm:right-0 sm:top-0 sm:w-[480px] sm:rounded-l-[28px] ${
          open ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full"
        }`}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-gray-300" />
        </div>

        {/* Header */}
        <div className="flex justify-between border-b px-6 py-5">
          <div>
            {subtitle && (
              <div className="text-[11px] uppercase tracking-widest text-gray-400">
                {subtitle}
              </div>
            )}
            <h2 className="text-base font-semibold">{title}</h2>
          </div>

          <div className="flex items-center gap-2">
            {badge && (
              <span className="rounded-full border px-2 py-1 text-xs text-gray-500">
                {badge}
              </span>
            )}

            <button onClick={onClose} className="h-8 w-8 rounded border">
              ✕
            </button>
          </div>
        </div>

        {/* Progress */}
        {loading && (
          <div className="h-0.5 bg-gray-100">
            <div className="h-full w-2/3 bg-black animate-pulse" />
          </div>
        )}

        {/* Steps */}
        {steps && (
          <div className="border-b px-6 py-3 flex gap-2">
            {steps.map((s) => (
              <DrawerStep key={s.number} {...s} />
            ))}
          </div>
        )}

        {/* Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
          {children}

          {error && (
            <div className="mt-4 text-red-600 text-sm">{error}</div>
          )}

          {footer && <div className="mt-6">{footer}</div>}
        </div>
      </div>
    </>
  );
}

// Step component
function DrawerStep({
  number,
  label,
  done,
  active,
}: {
  number: number;
  label: string;
  done?: boolean;
  active?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`h-5 w-5 flex items-center justify-center rounded-full border text-[10px] ${
          done
            ? "bg-green-100 text-green-700"
            : active
            ? "bg-black text-white"
            : "text-gray-400"
        }`}
      >
        {done ? "✓" : number}
      </div>
      <span className="text-xs">{label}</span>
    </div>
  );
}
