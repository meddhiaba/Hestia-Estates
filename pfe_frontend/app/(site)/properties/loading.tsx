// Renders the loading component.
export default function Loading() {
  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-10">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-foreground/5" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr] 2xl:grid-cols-[380px_1fr]">
        <div className="h-[520px] animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[320px] animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}
