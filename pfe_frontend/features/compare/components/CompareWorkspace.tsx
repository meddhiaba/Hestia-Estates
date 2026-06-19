"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

import ImgWithFallback from "@/components/ImgWithFallback";
import { formatArea, formatCurrencyTND } from "@/lib/format";
import { gouvernorateLabel, propertyStatusLabel, propertyTypeLabel, transactionTypeLabel } from "@/lib/labels";
import { getPropertyCoverImage } from "@/lib/media";
import type { Property } from "@/lib/models";
import { writeCompareIds } from "@/features/compare/compare";

// Renders the compare workspace component.
export default function CompareWorkspace({
  initialIds,
  properties,
}: {
  initialIds: string[];
  properties: Property[];
}) {
  const router = useRouter();

  useEffect(() => {
    writeCompareIds(initialIds);
  }, [initialIds]);

  const byId = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const ordered = useMemo(
    () => initialIds.map((id) => byId.get(id)).filter(Boolean) as Property[],
    [initialIds, byId]
  );

  // Handles go to ids.
  function goToIds(nextIds: string[]) {
    writeCompareIds(nextIds);
    if (nextIds.length < 2) {
      router.replace("/properties");
      return;
    }
    router.replace(`/compare?ids=${encodeURIComponent(nextIds.join(","))}`, { scroll: false });
  }

  // Handles remove one.
  function removeOne(propertyId: string) {
    goToIds(initialIds.filter((id) => id !== propertyId));
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-10">
      <div className="rounded-[2rem] border border-border bg-gradient-to-br from-surface to-surface-2/45 p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Compare Workspace</p>
            <h1 className="font-heading text-4xl text-foreground">Compare properties</h1>
            <p className="text-sm text-muted">Side-by-side details for your shortlisted listings.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground">
              {ordered.length} {ordered.length > 1 ? "properties" : "property"}
            </span>
            <button
              type="button"
              onClick={() => goToIds([])}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md"
            >
              Clear all
            </button>
            <Link
              href="/properties"
              className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90"
            >
              Back to listings
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-auto rounded-3xl border border-border bg-surface shadow-sm">
        <table className="min-w-[1020px] w-full text-left text-sm">
          <thead className="bg-surface-2/70 text-muted">
            <tr>
              <th className="p-3">Property</th>
              <th className="p-3">Price</th>
              <th className="p-3">Surface</th>
              <th className="p-3">Type</th>
              <th className="p-3">Status</th>
              <th className="p-3">Location</th>
              <th className="p-3">Agent</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((p) => {
              const gov = p.gouvernorats ? gouvernorateLabel[p.gouvernorats] : "N/A";
              const cover = getPropertyCoverImage(p);
              return (
                <tr key={p.id} className="border-t border-border/80 align-top">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="h-16 w-24 overflow-hidden rounded-xl border border-border bg-surface-2">
                        <ImgWithFallback
                          alt={p.title}
                          src={cover}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="space-y-1">
                        <Link href={`/properties/${p.id}`} className="font-semibold text-foreground hover:underline">
                          {p.title}
                        </Link>
                        <div className="text-xs text-muted">{p.address || "Address not provided"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-semibold">{formatCurrencyTND(p.price)}</td>
                  <td className="p-3">{formatArea(p.surface)}</td>
                  <td className="p-3">
                    <div className="text-xs text-muted">{transactionTypeLabel[p.transaction_type]}</div>
                    <div className="font-medium text-foreground">{propertyTypeLabel[p.type]}</div>
                  </td>
                  <td className="p-3">{propertyStatusLabel[p.status]}</td>
                  <td className="p-3">{gov}</td>
                  <td className="p-3">{p.agent ? `${p.agent.first_name} ${p.agent.last_name}` : "N/A"}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => removeOne(p.id)}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground transition hover:-translate-y-0.5 hover:border-rose-300 hover:text-rose-700"
                      aria-label={`Remove ${p.title} from comparison`}
                    >
                      <i className="fa-regular fa-trash-can" aria-hidden="true" />
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
