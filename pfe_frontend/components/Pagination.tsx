import type { Pagination as PaginationType } from "@/lib/api/types";
import Link from "next/link";

// Builds href.
function buildHref(basePath: string, searchParams: Record<string, string | string[] | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [name, value] of Object.entries(searchParams)) {
    if (name === "page") continue;
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        const v = String(item).trim();
        if (!v) continue;
        qs.append(name, v);
      }
    } else {
      const v = String(value).trim();
      if (!v) continue;
      qs.set(name, v);
    }
  }

  qs.set("page", String(page));
  const str = qs.toString();
  return str ? `${basePath}?${str}` : basePath;
}

// Renders the pagination component.
export default function Pagination({
  basePath,
  searchParams,
  pagination,
}: {
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  pagination: PaginationType;
}) {
  const { page, totalPages, hasNextPage, hasPrevPage } = pagination;
  const prevHref = buildHref(basePath, searchParams, Math.max(1, page - 1));
  const nextHref = buildHref(basePath, searchParams, Math.min(totalPages, page + 1));

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="text-sm text-muted">
        Page <span className="font-medium text-foreground">{page}</span> / {totalPages}
      </div>
      <div className="flex items-center gap-2">
        <Link
          href={prevHref}
          aria-disabled={!hasPrevPage}
          tabIndex={hasPrevPage ? 0 : -1}
          className={[
            "inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 active:translate-y-0",
            hasPrevPage ? "hover:bg-surface-2 hover:shadow-md" : "pointer-events-none opacity-50",
          ].join(" ")}
        >
          <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Previous
        </Link>

        <Link
          href={nextHref}
          aria-disabled={!hasNextPage}
          tabIndex={hasNextPage ? 0 : -1}
          className={[
            "inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:-translate-y-0.5 active:translate-y-0",
            hasNextPage ? "hover:bg-brand/90 hover:shadow-md" : "pointer-events-none opacity-50",
          ].join(" ")}
        >
          Next <i className="fa-solid fa-arrow-right" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
