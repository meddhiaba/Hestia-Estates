"use client";

import dynamic from "next/dynamic";

const CookieConsentManager = dynamic(() => import("@/components/cookies/CookieConsentManager"), {
  ssr: false,
});

// Renders the cookie consent manager mount component.
export default function CookieConsentManagerMount() {
  return <CookieConsentManager />;
}

