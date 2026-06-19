"use client";

type PerPageSelectProps = {
  actionPath: string;
  currentLimit: number;
  currentSearch?: string;
  searchParamName?: string;
  preserveParams?: Record<string, string | undefined>;
  options: number[];
};

// Renders the per page select component.
export default function PerPageSelect({
  actionPath,
  currentLimit,
  currentSearch = "",
  searchParamName = "search",
  preserveParams,
  options,
}: PerPageSelectProps) {
  const preservedEntries = Object.entries(preserveParams || {}).filter(([, value]) => {
    return Boolean(String(value || "").trim());
  });

  return (
    <form action={actionPath} method="get" className="flex items-center gap-2">
      <input type="hidden" name="page" value="1" />

      {currentSearch.trim() ? (
        <input type="hidden" name={searchParamName} value={currentSearch} />
      ) : null}

      {preservedEntries.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={String(value)} />
      ))}

      <label className="flex items-center gap-2 text-sm text-muted">
        <span>Per page</span>
        <select
          name="limit"
          value={String(currentLimit)}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-10 rounded-xl border border-border bg-surface px-4 text-sm shadow-sm outline-none focus:border-brand/40"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
