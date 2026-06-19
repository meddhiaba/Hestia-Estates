import Link from "next/link";

import PerPageSelect from "@/components/PerPageSelect";
import Pagination from "@/components/Pagination";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess, ApiListSuccess } from "@/lib/api/types";
import { composeEmailHref } from "@/lib/email";
import type { AgentSummary } from "@/lib/models";
import SearchBar from "@/components/SearchBar";

type PageProps = {
  searchParams: Promise<{
    search?: string;
    page?: string;
    limit?: string;
  }>;
};

// Renders the agents page component.
export default async function AgentsPage({ searchParams }: PageProps) {
  const params = await searchParams;

  const search = params.search ?? "";
  const page = Number(params.page ?? 1);

  const perPageOptions = [4, 16, 32];
  const rawLimit = Number(params.limit ?? perPageOptions[0]);
  const limit = perPageOptions.includes(rawLimit) ? rawLimit : perPageOptions[0];

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status: "ACTIVE",
  });

  if (search.trim()) { query.set("search", search.trim());}

  const data = await apiFetchServer<ApiListSuccess<AgentSummary>>(`/agents?${query.toString()}`);

  const agents = data.data ?? [];
  const pagination = data.pagination;
  const ratingSummaries = await Promise.all(
    agents.map(async (agent) => {
      try {
        const summary = await apiFetchServer<ApiItemSuccess<{ average: number; count: number }>>(
          `/reviews/agents/${agent.id}/summary`
        );
        return [agent.id, summary.data] as const;
      } catch {
        return [agent.id, { average: 0, count: 0 }] as const;
      }
    })
  );
  const ratingsByAgentId = new Map(ratingSummaries);

  const total = pagination?.total ?? 0;
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16">
      <div className="pt-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Advisors</p>
        <h1 className="mt-1 font-heading text-4xl text-foreground">Hestia Estate team</h1>
        <p className="mt-2 text-sm text-muted">Meet the professionals supporting your property decisions.</p>
      </div>

      <SearchBar
        actionPath="/agents"
        defaultValue={search}
        limit={String(limit)}
        placeholder="Search advisors..."
      />

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted">
          {total > 0 ? `Showing ${start}-${end} of ${total} (per page: ${limit})` : `Showing 0 results (per page: ${limit})`}
        </div>

        <PerPageSelect
          actionPath="/agents"
          currentLimit={limit}
          currentSearch={search}
          options={perPageOptions}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {agents.map((agent) => {
          const rating = ratingsByAgentId.get(agent.id) ?? { average: 0, count: 0 };
          const hasReviews = rating.count > 0;
          return (
          <article
            key={agent.id}
            className="group relative rounded-3xl border border-border bg-surface p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <Link
              href={`/agents/${agent.id}`}
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 z-0 rounded-3xl"
            />

            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/agents/${agent.id}`} className="text-lg font-semibold text-foreground hover:underline">
                    {agent.first_name} {agent.last_name}
                  </Link>
                  <div className="mt-1 break-words text-sm text-muted">
                    {agent.email ? (
                      <a
                        href={composeEmailHref({
                          to: agent.email,
                          subject: `Inquiry for advisor ${agent.first_name} ${agent.last_name}`,
                          body: `Hello ${agent.first_name},\n\nI would like guidance for finding a property.\n\nMy request:\n`,
                          preferGmail: true,
                        })}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                      >
                        {agent.email}
                      </a>
                    ) : (
                      "-"
                    )}
                  </div>
                </div>

                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
                  <i className="fa-solid fa-user-tie" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm text-muted">
                <div className="flex items-center gap-2">
                  <i className="fa-solid fa-star text-amber-500" aria-hidden="true" />
                  {hasReviews ? (
                    <span className="text-foreground">
                      {rating.average.toFixed(1)} ({rating.count} {rating.count > 1 ? "reviews" : "review"})
                    </span>
                  ) : (
                    <span>No reviews yet</span>
                  )}
                </div>

                {agent.phone ? (
                  <div className="flex items-center gap-2">
                    <i className="fa-solid fa-phone text-brand" aria-hidden="true" />
                    <a className="hover:underline" href={`tel:${agent.phone}`}>
                      {agent.phone}
                    </a>
                  </div>
                ) : null}

                {agent._count ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-foreground/5 px-2 py-1 text-foreground">
                      <i className="fa-solid fa-house" aria-hidden="true" />
                      {agent._count.properties} properties
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-foreground/5 px-2 py-1 text-foreground">
                      <i className="fa-solid fa-calendar-check" aria-hidden="true" />
                      {agent._count.appointments} visits
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="mt-4">
                <Link
                  href={`/agents/${agent.id}`}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md"
                >
                  View profile <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {agents.length === 0 && ( <div className="mt-12 text-center text-muted">No advisors found.</div>) }

      <div className="mt-10">
        <Pagination
          basePath="/agents"
          searchParams={params}
          pagination={pagination}
        />
      </div>
    </div>
  );
} 

