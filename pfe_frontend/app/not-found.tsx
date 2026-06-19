import Link from "next/link";

// Renders the not found component.
export default function NotFound() {
  return (
    <main
      className="relative isolate overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(circle at 0% 0%, rgba(184,111,82,0.24), transparent 45%), radial-gradient(circle at 100% 10%, rgba(85,107,87,0.2), transparent 40%), linear-gradient(135deg, #f7f3ec 0%, #efe4d2 55%, #f7f3ec 100%)",
      }}
    >
      <div className="pointer-events-none absolute -top-20 left-[-5rem] h-56 w-56 rounded-full bg-brand/10 blur-3xl animate-[ui-float_9s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute -bottom-20 right-[-4rem] h-52 w-52 rounded-full bg-brand-2/20 blur-3xl animate-[ui-float_10s_ease-in-out_infinite]" />

      <section className="mx-auto min-h-dvh max-w-5xl px-4 py-10 sm:py-16">
        <div className="rounded-[2rem] border border-border/80 bg-surface/95 p-6 shadow-[0_20px_55px_rgba(43,42,40,0.14)] backdrop-blur sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Page Not Found</p>

          <div className="mt-3 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-border bg-brand/10 text-brand">
              <i className="fa-solid fa-compass-drafting" aria-hidden="true" />
            </div>
            <p className="text-sm text-muted">We could not find the page you requested.</p>
          </div>

          <h1 className="mt-5 font-heading text-5xl leading-tight text-foreground sm:text-7xl">404</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted">
            This address may have changed, expired, or never existed. Let&apos;s guide you back to active listings and
            trusted routes.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90"
            >
              Back Home
            </Link>
            <Link
              href="/properties"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-foreground transition hover:border-brand/50 hover:text-brand"
            >
              Browse Properties
            </Link>
            <Link
              href="/help-desk"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-foreground transition hover:border-brand/50 hover:text-brand"
            >
              Open Help Desk
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
