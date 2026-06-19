"use client";

import { useSyncExternalStore } from "react";
import Icon from "@/components/Icon";

type Theme = "light" | "dark";

const DEFAULT_THEME: Theme = "light";

// Returns theme.
function getTheme(): Theme {
  if (typeof document === "undefined") return DEFAULT_THEME;
  const t = document.documentElement.dataset.theme;
  return t === "dark" ? "dark" : "light";
}

type Listener = () => void;
const listeners = new Set<Listener>();

// Handles subscribe.
function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Handles emit.
function emit() {
  for (const listener of listeners) listener();
}

// Renders the theme toggle component.
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => DEFAULT_THEME);

  // Handles toggle.
  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
    emit();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md active:translate-y-0"
      data-i18n-aria-label={theme === "dark" ? "theme.switchToLight" : "theme.switchToDark"}
      data-i18n-title={theme === "dark" ? "theme.lightTitle" : "theme.darkTitle"}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={theme === "dark" ? "Light theme" : "Dark theme"}
    >
      <Icon
        name={theme === "dark" ? "sun" : "moon"}
        className={theme === "dark" ? "size-4 text-brand" : "size-4 text-brand-2"}
      />
      <span className="hidden sm:inline" data-i18n={theme === "dark" ? "common.light" : "common.dark"}>
        {theme === "dark" ? "Light" : "Dark"}
      </span>
    </button>
  );
}
