import Link from "next/link";

type SearchBarProps = {
  actionPath: string;
  defaultValue?: string;
  limit?: string;
  placeholder?: string;
  buttonLabel?: string;
  hiddenFields?: Record<string, string | number | undefined>;
};

// Renders the search bar component.
export default function SearchBar({
  actionPath,
  defaultValue = "",
  limit = "12",
  placeholder = "Search agents",
  buttonLabel = "Search",
  hiddenFields = {},
}: SearchBarProps) {
  const clearQuery = new URLSearchParams({
    limit,
    page: "1",
  });

  for (const [name, value] of Object.entries(hiddenFields)) {
    if (name === "page" || name === "limit" || name === "search") continue;
    if (value === undefined || value === null) continue;
    const normalized = String(value).trim();
    if (!normalized) continue;
    clearQuery.set(name, normalized);
  }

  const clearHref = `${actionPath}?${clearQuery.toString()}`;

  return (
    <div className="sticky top-20 z-20 border-b border-border/60 bg-background/90 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto w-full max-w-6xl px-4">
        <form
          action={actionPath}
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="limit" value={limit} />
          {Object.entries(hiddenFields).map(([name, value]) => {
            if (name === "page" || name === "limit" || name === "search") return null;
            if (value === undefined || value === null) return null;
            const normalized = String(value).trim();
            if (!normalized) return null;

            return <input key={name} type="hidden" name={name} value={normalized} />;
          })}

          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <i className="fa-solid fa-magnifying-glass" />
            </span>

            <input
              name="search"
              defaultValue={defaultValue}
              placeholder={placeholder}
              className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-10 text-sm shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/20"
            />

            {defaultValue && (
              <Link
                href={clearHref}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              >
                <i className="fa-solid fa-circle-xmark" />
              </Link>
            )}
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90 sm:w-auto"
          >
            {buttonLabel}
          </button>
        </form>
      </div>
    </div>
  );
}
