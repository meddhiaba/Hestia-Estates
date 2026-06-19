"use client";

import { useEffect } from "react";
import { rememberRecentlyViewedPropertyId } from "@/features/properties/recentlyViewed";

// Renders the track viewed property component.
export default function TrackViewedProperty({ propertyId }: { propertyId: string }) {
  useEffect(() => {
    rememberRecentlyViewedPropertyId(propertyId);
  }, [propertyId]);

  return null;
}
