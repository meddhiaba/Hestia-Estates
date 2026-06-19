"use client";

import type { ReactNode } from "react";

interface SlideUpProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  yOffset?: number;
  className?: string;
  amount?: number | "some" | "all";
}

// Renders the slide up component.
export function SlideUp({
  children,
  className = "",
}: SlideUpProps) {
  return (
    <div className={className}>
      {children}
    </div>
  );
}
