"use client";

import { useEffect } from "react";

const FA_LINK_ID = "fa-css-link";
const FA_HREF = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css";

// Renders the font awesome loader component.
export default function FontAwesomeLoader() {
  useEffect(() => {
    const existing = document.getElementById(FA_LINK_ID);

    if (existing) return;

    const link = document.createElement("link");
    link.id = FA_LINK_ID;
    link.rel = "stylesheet";
    link.href = FA_HREF;
    // Load asynchronously to reduce render-blocking CSS cost on first paint.
    link.media = "print";
    link.onload = () => {
      link.media = "all";
    };
    link.referrerPolicy = "no-referrer";
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }, []);

  return null;
}
