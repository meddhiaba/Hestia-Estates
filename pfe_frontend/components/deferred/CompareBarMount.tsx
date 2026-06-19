"use client";

import dynamic from "next/dynamic";

const CompareBar = dynamic(() => import("@/features/compare/components/CompareBar"), {
  ssr: false,
});

// Renders the compare bar mount component.
export default function CompareBarMount() {
  return <CompareBar />;
}

