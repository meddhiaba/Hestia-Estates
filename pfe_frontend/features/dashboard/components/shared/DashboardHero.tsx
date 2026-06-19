import type { ReactNode } from "react";

type DashboardHeroProps = {
  badgeIconClassName: string;
  badgeLabel: string;
  title: string;
  description: string;
  actions?: ReactNode;
};

// Renders the dashboard hero component.
export default function DashboardHero({
  badgeIconClassName,
  badgeLabel,
  title,
  description,
  actions,
}: DashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-border bg-[radial-gradient(ellipse_at_top_left,rgba(85,107,87,.20),transparent_56%),radial-gradient(ellipse_at_80%_15%,rgba(184,111,82,.22),transparent_54%)] p-6 shadow-sm">
      <div className="pointer-events-none absolute -right-12 -top-16 size-40 rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 bottom-0 size-44 rounded-full bg-brand-2/15 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            <i className={badgeIconClassName} aria-hidden="true" />
            {badgeLabel}
          </p>
          <h2 className="mt-3 font-heading text-3xl text-foreground">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>
        </div>

        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
