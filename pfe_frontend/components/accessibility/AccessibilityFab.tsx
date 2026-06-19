"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import AccessibilityControls from "./AccessibilityControls";

// Renders the accessibility fab component.
export default function AccessibilityFab() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-24 right-4 z-[60] sm:bottom-5 sm:right-5" data-a11y-preserve-color>
        <button
          onClick={() => setIsOpen(true)}
          className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface/90 text-brand shadow-lg backdrop-blur transition hover:-translate-y-0.5 hover:bg-surface hover:shadow-xl active:translate-y-0"
          data-i18n-aria-label="a11y.fab"
          data-i18n-title="a11y.fab"
          aria-label="Accessibility"
          title="Accessibility"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-brand/10">
            <Icon name="accessibility" className="size-5" />
          </span>
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm sm:p-6" data-a11y-preserve-color>
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/90 px-6 py-4 backdrop-blur">
              <h2 className="text-xl font-semibold text-foreground" data-i18n="a11y.fab">Accessibility</h2>
              <button
                onClick={() => setIsOpen(false)}
                className="grid size-10 place-items-center rounded-full bg-surface-2 text-muted hover:text-foreground transition"
                aria-label="Close"
              >
                <Icon name="x" className="size-5" />
              </button>
            </div>
            <div className="p-4 sm:p-6">
              <AccessibilityControls />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
