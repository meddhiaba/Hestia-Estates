"use client";

import { useEffect } from "react";

import { readCookieConsent } from "@/lib/cookies/consent";

const GA_SCRIPT_ID = "hestia-ga-script";
const GA_INLINE_ID = "hestia-ga-inline";
const META_INLINE_ID = "hestia-meta-inline";

// Handles remove node by id.
function removeNodeById(id: string) {
  const node = document.getElementById(id);
  if (node?.parentNode) {
    node.parentNode.removeChild(node);
  }
}

// Handles upsert script.
function upsertScript({
  id,
  src,
  async = false,
  inlineCode,
}: {
  id: string;
  src?: string;
  async?: boolean;
  inlineCode?: string;
}) {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement("script");
    script.id = id;
    document.head.appendChild(script);
  }

  if (src) {
    script.src = src;
    script.async = async;
  } else if (inlineCode) {
    script.textContent = inlineCode;
  }
}

// Applies trackers.
function applyTrackers() {
  const consent = readCookieConsent();
  const hasAnalyticsConsent = Boolean(consent?.preferences.analytics);
  const hasMarketingConsent = Boolean(consent?.preferences.marketing);
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";
  const metaPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "";

  if (hasAnalyticsConsent && gaId) {
    upsertScript({
      id: GA_SCRIPT_ID,
      src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`,
      async: true,
    });
    upsertScript({
      id: GA_INLINE_ID,
      inlineCode: `
window.dataLayer = window.dataLayer || [];
// Handles gtag.
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');
      `.trim(),
    });
  } else {
    removeNodeById(GA_SCRIPT_ID);
    removeNodeById(GA_INLINE_ID);
  }

  if (hasMarketingConsent && metaPixelId) {
    upsertScript({
      id: META_INLINE_ID,
      inlineCode: `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${metaPixelId}');
fbq('track', 'PageView');
      `.trim(),
    });
  } else {
    removeNodeById(META_INLINE_ID);
    const w = window as typeof window & { fbq?: ((...args: unknown[]) => void) & { queue?: unknown[] } };
    if (w.fbq?.queue) {
      w.fbq.queue.length = 0;
    }
  }
}

// Renders the consent trackers component.
export default function ConsentTrackers() {
  useEffect(() => {
    applyTrackers();

    // Handles on consent updated.
    const onConsentUpdated = () => applyTrackers();
    window.addEventListener("hestia:cookie-consent-updated", onConsentUpdated);

    return () => {
      window.removeEventListener("hestia:cookie-consent-updated", onConsentUpdated);
    };
  }, []);

  return null;
}
