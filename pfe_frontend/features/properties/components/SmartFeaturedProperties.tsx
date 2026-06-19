"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import PropertyCard from "@/features/properties/components/PropertyCard";
import { StaggerContainer, StaggerItem } from "@/components/animations/StaggerContainer";
import { apiFetchClient } from "@/lib/api/client";
import type { Property } from "@/lib/models";
import { readRecentlyViewedPropertyIds } from "@/features/properties/recentlyViewed";

type SimilarResponse = {
  success: boolean;
  data: Property[];
};

type FavoritesResponse = {
  success: boolean;
  data: Property[];
};

// Reads search hints.
function readSearchHints() {
  if (typeof window === "undefined") {
    return {
      transactionType: "",
      propertyType: "",
      governorateTokens: [] as string[],
    };
  }

  const params = new URLSearchParams(window.location.search);
  // Handles raw govs.
  const rawGovs = (params.get("gouvernorats") || "")
    .split(/[;,|]/g)
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);

  return {
    transactionType: (params.get("transaction_type") || "").trim().toUpperCase(),
    propertyType: (params.get("type") || "").trim().toUpperCase(),
    governorateTokens: rawGovs,
  };
}

// Renders the smart featured properties component.
export default function SmartFeaturedProperties({
  maxItems = 6,
}: {
  maxItems?: number;
}) {
  const [loading, setLoading] = useState(true);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [recommended, setRecommended] = useState<Property[]>([]);

  useEffect(() => {
    let cancelled = false;

    // Handles run.
    async function run() {
      const viewedIds = readRecentlyViewedPropertyIds();
      if (cancelled) return;
      setRecentlyViewedIds(viewedIds);

      if (viewedIds.length === 0) {
        setRecommended([]);
        setLoading(false);
        return;
      }

      try {
        const searchHints = readSearchHints();
        const [favoritesResponse, responses] = await Promise.all([
          apiFetchClient<FavoritesResponse>("/client-portal/favorites")
            .then((res) => res.data || [])
            .catch(() => [] as Property[]),
          Promise.all(
            viewedIds.slice(0, 6).map((id, index) =>
              apiFetchClient<SimilarResponse>(`/properties/${id}/similar?limit=${index === 0 ? 8 : 5}`)
                .then((res) => res.data || [])
                .catch(() => [] as Property[])
            )
          ),
        ]);

        const favoriteIds = new Set((favoritesResponse || []).map((property) => property.id).filter(Boolean));
        const sourceWeights = viewedIds
          .slice(0, 6)
          .reduce<Record<string, number>>((acc, id, index) => {
            const decay = Math.max(2, 12 - index * 2);
            acc[id] = decay;
            return acc;
          }, {});

        if (cancelled) return;

        const viewedSet = new Set(viewedIds);
        const scored = new Map<string, { property: Property; score: number }>();

        responses.forEach((group, sourceIndex) => {
          const sourceId = viewedIds[sourceIndex];
          const sourceWeight = sourceWeights[sourceId] || 1;

          for (const item of group) {
            if (!item?.id) continue;
            if (viewedSet.has(item.id)) continue;

            let score = sourceWeight;

            if (favoriteIds.has(item.id)) {
              score += 9;
            }

            if (
              searchHints.transactionType &&
              String(item.transaction_type || "").toUpperCase() === searchHints.transactionType
            ) {
              score += 4;
            }

            if (
              searchHints.propertyType &&
              String(item.type || "").toUpperCase() === searchHints.propertyType
            ) {
              score += 3;
            }

            const itemGov = String(item.gouvernorats || "").toUpperCase();
            if (itemGov && searchHints.governorateTokens.includes(itemGov)) {
              score += 3;
            }

            const createdAtMs = item.created_at ? new Date(item.created_at).getTime() : 0;
            if (Number.isFinite(createdAtMs) && createdAtMs > 0) {
              const ageDays = Math.max(0, (Date.now() - createdAtMs) / 86400000);
              score += Math.max(0, 2.5 - ageDays / 35);
            }

            const existing = scored.get(item.id);
            if (!existing || score > existing.score) {
              scored.set(item.id, { property: item, score });
            }
          }
        });

        const merged = Array.from(scored.values())
          .sort((a, b) => b.score - a.score)
          .slice(0, maxItems)
          .map((entry) => entry.property);

        setRecommended(merged);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [maxItems]);

  const hasRecommendations = recommended.length > 0;
  const title = useMemo(() => {
    if (hasRecommendations) return "Recommended for you";
    if (recentlyViewedIds.length > 0) return "Selected opportunities";
    return "Recommendations unlock after browsing";
  }, [hasRecommendations, recentlyViewedIds.length]);

  const subtitle = useMemo(() => {
    if (hasRecommendations) return "Based on properties you recently viewed.";
    if (recentlyViewedIds.length > 0) return "Browse a bit more to help us find stronger similar matches.";
    return "Browse properties first, then we show similar listings here.";
  }, [hasRecommendations, recentlyViewedIds.length]);

  if (loading) {
    return (
      <div className="mt-8 rounded-3xl border border-border bg-surface-2/50 p-8 text-center">
        <p className="text-sm text-muted">Preparing your recommendations...</p>
      </div>
    );
  }

  if (!hasRecommendations) {
    return (
      <div className="mt-8 rounded-3xl border border-border bg-surface-2/50 p-8 text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand">
          <i className="fa-solid fa-house text-base" aria-hidden="true" />
        </div>
        <p className="text-lg font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
        <Link
          href="/properties"
          className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90"
        >
          Explore Properties
        </Link>
      </div>
    );
  }

  return (
    <StaggerContainer className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {recommended.map((property) => (
        <StaggerItem key={property.id}>
          <PropertyCard property={property} />
        </StaggerItem>
      ))}
    </StaggerContainer>
  );
}
