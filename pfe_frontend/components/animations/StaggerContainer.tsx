"use client";

import type { ReactNode } from "react";

interface StaggerContainerProps {
  children: ReactNode;
  delayChildren?: number;
  staggerChildren?: number;
  className?: string;
  viewportAmount?: number | "some" | "all";
}

// Renders the stagger container component.
export function StaggerContainer({
  children,
  className = "",
}: StaggerContainerProps) {
  return (
    <div className={className}>
      {children}
    </div>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  yOffset?: number;
}

// Renders the stagger item component.
export function StaggerItem({ children, className = "" }: StaggerItemProps) {
  return (
    <div className={className}>
      {children}
    </div>
  );
}
