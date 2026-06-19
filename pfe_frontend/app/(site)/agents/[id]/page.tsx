import Link from "next/link";
import { notFound } from "next/navigation";

import { RatingWidget } from "@/features/feedback";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import { composeEmailHref } from "@/lib/email";
import { formatCurrencyTND } from "@/lib/format";
import { propertyStatusLabel } from "@/lib/labels";
import type { AgentSummary, PropertyStatus } from "@/lib/models";

type AgentPropertyLite = {
  id: string;
  title: string;
  status: PropertyStatus;
  price: string | number;
};

type AgentDetails = AgentSummary & {
  properties?: AgentPropertyLite[];
};

export const revalidate = 0;

// Renders the agent details page component.
export default async function AgentDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let agent: AgentDetails;
  try {
    const res = await apiFetchServer<ApiItemSuccess<AgentDetails>>(`/agents/${id}`);
    agent = res.data;
  } catch {
    notFound();
  }

  let ratingSummary = { average: 0, count: 0 };
  try {
    const summary = await apiFetchServer<ApiItemSuccess<{ average: number; count: number }>>(
      `/reviews/agents/${id}/summary`
    );
    ratingSummary = summary.data;
  } catch {
    ratingSummary = { average: 0, count: 0 };
  }

  const displayName = `${agent.first_name} ${agent.last_name}`;
  // Handles listed properties.
  const listedProperties = (agent.properties ?? []).slice(0, 6);

  return (
    <div className="mx-auto max-w-screen-xl px-4 py-12">
      <div className="rounded-[2rem] border border-border bg-gradient-to-br from-surface to-surface-2/45 p-7 shadow-sm sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Advisor profile</p>
            <h1 className="font-heading text-4xl text-foreground sm:text-5xl">{displayName}</h1>
            <p className="text-sm text-muted">Contact details and current activity with Hestia Estate.</p>
          </div>
          <Link
            href="/agents"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
          >
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back to agents
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Average score</div>
            <div className="mt-1 text-2xl font-semibold text-foreground">
              {ratingSummary.count > 0 ? ratingSummary.average.toFixed(1) : "N/A"}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Reviews</div>
            <div className="mt-1 text-2xl font-semibold text-foreground">{ratingSummary.count}</div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Properties</div>
            <div className="mt-1 text-2xl font-semibold text-foreground">{agent._count?.properties ?? 0}</div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Visits</div>
            <div className="mt-1 text-2xl font-semibold text-foreground">{agent._count?.appointments ?? 0}</div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-heading text-3xl text-foreground">Current listings</h2>
          {listedProperties.length > 0 ? (
            <ul className="mt-4 grid gap-3">
              {listedProperties.map((property) => (
                <li key={property.id} className="rounded-2xl border border-border bg-surface-2/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/properties/${property.id}`} className="font-semibold text-foreground hover:underline">
                        {property.title}
                      </Link>
                      <div className="mt-1 text-sm text-muted">{propertyStatusLabel[property.status]}</div>
                    </div>
                    <div className="text-sm font-semibold text-foreground">{formatCurrencyTND(property.price)}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 text-sm text-muted">No active listings found for this advisor.</div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="font-heading text-2xl text-foreground">Contact</h2>
            <div className="mt-4 space-y-3 text-sm text-muted">
              {agent.email ? (
                <div className="flex min-w-0 items-start gap-2">
                  <i className="fa-solid fa-envelope mt-0.5 text-brand" aria-hidden="true" />
                  <a
                    href={composeEmailHref({
                      to: agent.email,
                      subject: `Inquiry for advisor ${displayName}`,
                      body: `Hello ${displayName},\n\nI would like to discuss a property search.\n\nMy request:\n`,
                      preferGmail: true,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 break-all hover:underline"
                  >
                    {agent.email}
                  </a>
                </div>
              ) : (
                <div>Email not provided.</div>
              )}
              {agent.phone ? (
                <div className="flex min-w-0 items-start gap-2">
                  <i className="fa-solid fa-phone mt-0.5 text-brand" aria-hidden="true" />
                  <a href={`tel:${agent.phone}`} className="min-w-0 break-all hover:underline">
                    {agent.phone}
                  </a>
                </div>
              ) : (
                <div>Phone not provided.</div>
              )}
            </div>
          </div>

          <RatingWidget
            targetType="agents"
            targetId={agent.id}
            title={`Rate ${agent.first_name}`}
            className="rounded-3xl border border-border bg-surface p-6 shadow-sm"
          />
        </aside>
      </div>
    </div>
  );
}
