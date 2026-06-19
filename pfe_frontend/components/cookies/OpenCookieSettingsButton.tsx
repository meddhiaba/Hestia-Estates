"use client";

import type { ReactNode } from "react";

// Renders the open cookie settings button component.
export default function OpenCookieSettingsButton({
  className,
  children = "Cookie Settings",
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        window.dispatchEvent(new Event("hestia:open-cookie-settings"));
      }}
    >
      {children}
    </button>
  );
}
