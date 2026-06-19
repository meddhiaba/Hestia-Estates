import Link from "next/link";

// Renders the not found component.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand/10 text-brand">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
      </div>
      <h1 className="mt-5 font-heading text-4xl text-foreground">Property not found</h1>
      <p className="mt-2 text-sm text-muted">This listing is unavailable or no longer active.</p>
      <div className="mt-6">
        <Link
          href="/properties"
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand/90"
        >
          Back to collection <i className="fa-solid fa-arrow-right" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
