import type { ReactNode } from "react";

type AuthFrameProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  panelTitle: string;
  panelDescription: string;
  highlights: string[];
  children: ReactNode;
};

// Renders the auth frame component.
export default function AuthFrame({
  eyebrow,
  title,
  subtitle,
  panelTitle,
  panelDescription,
  highlights,
  children,
}: AuthFrameProps) {
  return (
    <main
      className="relative isolate overflow-hidden py-8 sm:py-12"
      style={{
        backgroundImage:
          "radial-gradient(circle at 0% 0%, rgba(184,111,82,0.24), transparent 44%), radial-gradient(circle at 100% 10%, rgba(85,107,87,0.22), transparent 42%), linear-gradient(135deg, #f7f3ec 0%, #efe4d2 55%, #f7f3ec 100%)",
      }}
    >
      <div
        className="pointer-events-none absolute -top-28 left-[-5rem] h-56 w-56 rounded-full bg-brand/10 blur-3xl animate-[ui-float_9s_ease-in-out_infinite]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-20 right-[-4rem] h-52 w-52 rounded-full bg-brand-2/20 blur-3xl animate-[ui-float_10s_ease-in-out_infinite]"
        aria-hidden="true"
      />

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
        <section className="relative hidden overflow-hidden rounded-[2rem] border border-border/70 bg-surface/85 p-8 shadow-[0_18px_45px_rgba(43,42,40,0.14)] backdrop-blur lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface-2/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
              Hestia Experience
            </p>
            <h2 className="mt-5 font-heading text-5xl leading-tight text-foreground">
              {panelTitle}
            </h2>
            <p className="mt-4 max-w-md text-base text-muted">{panelDescription}</p>
          </div>

          <ul className="mt-8 grid gap-3 text-sm text-foreground">
            {highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-2xl border border-border/70 bg-surface-2/45 px-4 py-3"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand/85 text-xs text-white">
                  <i className="fa-solid fa-check" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="relative rounded-[2rem] border border-border/80 bg-surface/95 p-6 shadow-[0_20px_55px_rgba(43,42,40,0.14)] backdrop-blur animate-[ui-fade-up_520ms_ease-out] sm:p-8">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
            <h1 className="mt-3 font-heading text-4xl leading-tight text-foreground sm:text-5xl">
              {title}
            </h1>
            <p className="mt-3 text-sm text-muted sm:text-base">{subtitle}</p>
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}
