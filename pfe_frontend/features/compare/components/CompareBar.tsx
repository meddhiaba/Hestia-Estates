"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { readCompareIds, writeCompareIds } from "@/features/compare/compare";

// Renders the compare bar component.
export default function CompareBar() {
  const [ids, setIds] = useState<string[]>([]);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    // Handles sync.
    const sync = () => setIds(readCompareIds());
    sync();
    window.addEventListener("compare:update", sync);
    return () => window.removeEventListener("compare:update", sync);
  }, []);

  const href = useMemo(() => {
    if (ids.length === 0) return "/compare";
    return `/compare?ids=${encodeURIComponent(ids.join(","))}`;
  }, [ids]);

  if (ids.length === 0) return null;

  // Handles on clear.
  function onClear() {
    writeCompareIds([]);
    if (pathname?.startsWith("/compare")) {
      router.replace("/properties");
    }
  }

  return (
    <div className="fixed bottom-3 left-2 right-2 z-40 max-w-[calc(100vw-1rem)] sm:bottom-4 sm:left-1/2 sm:right-auto sm:w-[min(620px,95vw)] sm:max-w-none sm:-translate-x-1/2">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-sm">
          <div className="font-semibold">Comparison shortlist</div>
          <div className="break-words text-xs text-muted">{ids.length} {ids.length > 1 ? "properties" : "property"} selected</div>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-9 min-w-[84px] items-center justify-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            Clear
          </button>
          <Link
            href={href}
            className="inline-flex h-9 min-w-[88px] items-center justify-center rounded-xl bg-brand px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            Compare
          </Link>
        </div>
      </div>
    </div>
  );
}

