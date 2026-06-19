"use client";

import type { ReactNode } from "react";

interface FadeInProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
  amount?: number | "some" | "all";
}

// Renders the fade in component.
export function FadeIn({
  children,
  className = "",
}: FadeInProps) {
  return (
    <div className={className}>
      {children}
    </div>
  );
}
