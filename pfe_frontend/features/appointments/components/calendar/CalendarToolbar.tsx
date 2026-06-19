import Link from "next/link";
import type { CalendarView } from "@/features/appointments/calendar/types";
import {
  formatAnchorDateParam,
  formatToolbarTitle,
  getNextAnchorDate,
  getPreviousAnchorDate,
} from "@/features/appointments/calendar/utils";

type CalendarToolbarProps = {
  basePath: string;
  view: CalendarView;
  anchorDate: Date;
  searchParams: Record<string, string | undefined>;
};

// Builds href.
function buildHref(
  basePath: string,
  searchParams: Record<string, string | undefined>,
  overrides: Record<string, string>,
) {
  const query = new URLSearchParams();

  Object.entries(searchParams).forEach(([key, value]) => {
    if (typeof value === "string" && value.length > 0) {
      query.set(key, value);
    }
  });

  Object.entries(overrides).forEach(([key, value]) => {
    query.set(key, value);
  });

  return `${basePath}?${query.toString()}`;
}

// Renders the calendar toolbar component.
export default function CalendarToolbar({
  basePath,
  view,
  anchorDate,
  searchParams,
}: CalendarToolbarProps) {
  const prevDate = formatAnchorDateParam(getPreviousAnchorDate(view, anchorDate));
  const nextDate = formatAnchorDateParam(getNextAnchorDate(view, anchorDate));
  const todayDate = formatAnchorDateParam(new Date());

  return (
    <div className="flex max-w-full flex-col gap-4 rounded-3xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Link
          href={buildHref(basePath, searchParams, { date: todayDate })}
          className="inline-flex h-10 shrink-0 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted/30"
        >
          Today
        </Link>

        <div className="flex shrink-0 items-center rounded-full border border-border">
          <Link
            href={buildHref(basePath, searchParams, { date: prevDate })}
            className="inline-flex h-10 w-10 items-center justify-center rounded-l-full hover:bg-muted/30"
          >
            <i className="fa-solid fa-chevron-left" />
          </Link>

          <Link
            href={buildHref(basePath, searchParams, { date: nextDate })}
            className="inline-flex h-10 w-10 items-center justify-center rounded-r-full border-l border-border hover:bg-muted/30"
          >
            <i className="fa-solid fa-chevron-right" />
          </Link>
        </div>

        <div className="min-w-0 break-words text-base font-semibold text-foreground sm:text-lg">
          {formatToolbarTitle(view, anchorDate)}
        </div>
      </div>

      <div className="flex max-w-full flex-wrap gap-2">
        {(["month", "week", "day", "agenda"] as CalendarView[]).map((item) => (
          <Link
            key={item}
            href={buildHref(basePath, searchParams, { view: item })}
            className={`inline-flex h-10 min-w-[78px] items-center justify-center rounded-full px-4 text-sm font-medium ${
              view === item
                ? "bg-brand text-white"
                : "border border-border hover:bg-muted/30"
            }`}
          >
            {item.charAt(0).toUpperCase() + item.slice(1)}
          </Link>
        ))}
      </div>
    </div>
  );
}
