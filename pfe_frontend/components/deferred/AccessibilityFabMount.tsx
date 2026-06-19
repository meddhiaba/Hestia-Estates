"use client";

import dynamic from "next/dynamic";

const AccessibilityFab = dynamic(() => import("@/components/accessibility/AccessibilityFab"), {
  ssr: false,
});

// Renders the accessibility fab mount component.
export default function AccessibilityFabMount() {
  return <AccessibilityFab />;
}

