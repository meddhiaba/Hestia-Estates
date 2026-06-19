import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonStyles } from "@/components/ui/Button";
import { CompareButton } from "@/features/compare";
import { FavoritePropertyButton } from "@/features/favorites";
import { LoanSimulator } from "@/features/properties";
import { PropertyFeedbackCard } from "@/features/properties";
import { PropertyCard } from "@/features/properties";
import { PropertyMapEmbed } from "@/features/properties";
import { PropertyMediaGallery } from "@/features/properties";
import { RatingWidget } from "@/features/feedback";
import { ScheduleVisitTelegramButton } from "@/features/properties";
import { TrackViewedProperty } from "@/features/properties";

import { apiFetchServer } from "@/lib/api/server";
import type { ApiItemSuccess } from "@/lib/api/types";
import { composeEmailHref } from "@/lib/email";
import { getFavoritePropertyIds } from "@/features/favorites/server";
import { formatArea, formatCurrencyTND } from "@/lib/format";
import { gouvernorateLabel, propertyStatusLabel, propertyTypeLabel, transactionTypeLabel} from "@/lib/labels";
import type { Property } from "@/lib/models";

export const revalidate = 0;

// Generates metadata.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await apiFetchServer<ApiItemSuccess<Property>>(`/properties/${id}`);
    const property = res.data;
    const title = property.title || `Property ${id}`;
    const description = property.description?.substring(0, 160) || "Explore this listing with Hestia Estate.";
    const imageUrl = property.media_items?.[0]?.url || "/images/hestia/hero-hestia-home.jpg";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        images: [
          {
            url: imageUrl,
            width: 1200,
            height: 800,
            alt: title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [imageUrl],
      },
    };
  } catch {
    return { title: `Property ${id}` };
  }
}

// Renders the property detail page component.
export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let res: ApiItemSuccess<Property>;
  try {
    res = await apiFetchServer<ApiItemSuccess<Property>>(`/properties/${id}`);
  } 
  catch {
    notFound();
  }

  const property = res.data;

  let similar: Property[] = [];
  try {
    const similarRes = await apiFetchServer<{ success: boolean; data: Property[] }>(`/properties/${id}/similar?limit=4`,);
    similar = similarRes.data || [];
  } 
  catch {
    similar = [];
  }
  const favoritePropertyIds = await getFavoritePropertyIds();

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-12">
      <TrackViewedProperty propertyId={property.id} />
      <div className="space-y-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 text-brand">
                <i className="fa-solid fa-tag" aria-hidden="true" />
                {transactionTypeLabel[property.transaction_type]}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-foreground/5 px-3 py-1 text-foreground">
                <i className="fa-solid fa-building" aria-hidden="true" />
                {propertyTypeLabel[property.type]}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-2/10 px-3 py-1 text-brand-2">
                <i className="fa-solid fa-circle-info" aria-hidden="true" />
                {propertyStatusLabel[property.status]}
              </span>
              {property.gouvernorats ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-muted">
                  <i className="fa-solid fa-location-dot" aria-hidden="true" />
                  {gouvernorateLabel[property.gouvernorats]}
                </span>
              ) : null}
            </div>

            <h1 className="font-heading text-4xl leading-tight text-foreground sm:text-5xl">{property.title}</h1>
            <p className="break-words text-sm text-muted">
              <i className="fa-solid fa-location-dot text-brand" aria-hidden="true" />{" "}
              {property.address || "Address not provided"}
            </p>
          </div>

          <div className="w-full min-w-0 rounded-3xl border border-border bg-surface p-5 shadow-sm lg:w-auto lg:min-w-[260px]">
            <div className="text-xs uppercase tracking-[0.12em] text-muted">Price</div>
            <div className="mt-1 text-3xl font-semibold text-foreground">{formatCurrencyTND(property.price)}</div>
            <div className="mt-4">
              <CompareButton
                propertyId={property.id}
                showLabel
                className={buttonStyles({ variant: "secondary", size: "md", fullWidth: true })}
              />
            </div>
            <div className="mt-3">
              <FavoritePropertyButton
                propertyId={property.id}
                initialIsFavorite={favoritePropertyIds.has(property.id)}
                showLabel
                className={buttonStyles({
                  variant: "secondary",
                  size: "md",
                  fullWidth: true,
                  className: "disabled:opacity-70",
                })}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] 2xl:grid-cols-[1fr_420px]">
          <section className="space-y-6">
            <PropertyMediaGallery property={property} />

            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="font-heading text-3xl text-foreground">Property details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-surface-2/45 p-4">
                  <div className="text-sm text-muted">Area</div>
                  <div className="mt-1 font-semibold text-foreground">{formatArea(property.surface)}</div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-2/45 p-4">
                  <div className="text-sm text-muted">Bathrooms</div>
                  <div className="mt-1 font-semibold text-foreground">{property.bathrooms ?? "N/A"}</div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-2/45 p-4">
                  <div className="text-sm text-muted">Floors</div>
                  <div className="mt-1 font-semibold text-foreground">{property.number_floors ?? "N/A"}</div>
                </div>
                {property.agent ? (
                  <Link
                    href={`/agents/${property.agent.id}`}
                    className="rounded-2xl border border-border bg-surface-2/45 p-4 transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-sm"
                  >
                    <div className="text-sm text-muted">Assigned advisor</div>
                    <div className="mt-1 flex items-center justify-between gap-3 font-semibold text-foreground">
                      <span>
                        {property.agent.first_name} {property.agent.last_name}
                      </span>
                      <i className="fa-solid fa-arrow-up-right-from-square text-sm text-brand" aria-hidden="true" />
                    </div>
                  </Link>
                ) : (
                  <div className="rounded-2xl border border-border bg-surface-2/45 p-4">
                    <div className="text-sm text-muted">Assigned advisor</div>
                    <div className="mt-1 font-semibold text-foreground">N/A</div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="font-heading text-3xl text-foreground">Description</h2>
              <p className="mt-3 whitespace-pre-line leading-8 text-muted">
                {property.description || "No description provided."}
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="font-heading text-3xl text-foreground">Features</h2>
              {property.features && typeof property.features === "object" ? (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {Object.entries(property.features).map(([key, value]) => (
                    <li
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/45 px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-foreground">{key}</span>
                      <span className="truncate text-muted">{String(value)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">No features listed.</p>
              )}
            </div>

            {similar.length > 0 ? (
              <div className="rounded-3xl border border-border bg-surface p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-3xl text-foreground">Similar properties</h2>
                  <Link href="/properties" className="text-sm font-semibold text-brand hover:text-brand-2">
                    View all
                  </Link>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {similar.map((item) => (
                    <PropertyCard key={item.id} property={item} isFavorite={favoritePropertyIds.has(item.id)} />
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <aside className="space-y-4">
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
              <div className="text-sm font-semibold uppercase tracking-[0.12em] text-brand">Hestia Advisor</div>

              {property.agent ? (
                <div className="mt-3 min-w-0 space-y-2">
                  <div className="break-words text-xl font-semibold text-foreground">
                    <Link href={`/agents/${property.agent.id}`} className="hover:underline">
                      {property.agent.first_name} {property.agent.last_name}
                    </Link>
                  </div>

                  <div className="space-y-1 text-sm text-muted">
                    {property.agent.email ? (
                      <div className="flex min-w-0 items-start gap-2">
                        <i className="fa-solid fa-envelope text-brand" aria-hidden="true" />
                        <a
                          href={composeEmailHref({
                            to: property.agent.email,
                            subject: `Inquiry about ${property.title}`,
                            body: `Hello ${property.agent.first_name},\n\nI would like more details about this listing:\n- Property: ${property.title}\n- Property ID: ${property.id}\n\nMy question:\n`,
                            preferGmail: true,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className="min-w-0 break-all hover:underline"
                        >
                          {property.agent.email}
                        </a>
                      </div>
                    ) : null}
                    {property.agent.phone ? (
                      <div className="flex min-w-0 items-start gap-2">
                        <i className="fa-solid fa-phone text-brand" aria-hidden="true" />
                        <a href={`tel:${property.agent.phone}`} className="min-w-0 break-all hover:underline">
                          {property.agent.phone}
                        </a>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="mt-2 text-sm text-muted">No advisor assigned.</div>
              )}

              <div className="mt-5 rounded-2xl border border-border bg-[linear-gradient(135deg,rgba(85,107,87,0.1),rgba(184,111,82,0.12))] p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    <i className="fa-brands fa-telegram" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">Book your private viewing</div>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Continue in Telegram for a guided booking flow and instant confirmation.
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  {/* <ScheduleVisitTelegramButton propertyId={property.id} label="Book, reschedule or cancel a visit on Telegram" /> */}
                  <ScheduleVisitTelegramButton
                    propertyId={property.id}
                    property={property}   
                  />
                  
                </div>
              </div>

              <div className="mt-4 grid gap-2">
                <RatingWidget
                  targetType="properties"
                  targetId={property.id}
                  title="Rate this property"
                  className="rounded-2xl border border-border bg-surface-2/45 p-4"
                />
                {property.agent ? (
                  <RatingWidget
                    targetType="agents"
                    targetId={property.agent.id}
                    title="Rate this advisor"
                    className="rounded-2xl border border-border bg-surface-2/45 p-4"
                  />
                ) : null}
                <PropertyFeedbackCard
                  propertyId={property.id}
                  propertyTitle={property.title}
                  recipientEmail={property.agent?.email || "contact.hestiaestates@gmail.com"}
                />

                <Link
                  href={property.agent ? `/agents/${property.agent.id}` : "/agents"}
                  className="rounded-2xl border border-border bg-surface-2/45 p-4 text-left transition hover:border-brand/30"
                >
                  <div className="text-sm text-muted">Advisor profile</div>
                  <div className="mt-1 font-semibold text-foreground">
                    {property.agent ? "Open advisor page" : "Browse advisors"}
                  </div>
                </Link>

                <Link
                  href="/properties"
                  className="inline-flex h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-center text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2"
                >
                  <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back to properties
                </Link>
              </div>
            </div>

            <PropertyMapEmbed property={property} height={260} />
            <LoanSimulator price={property.price} transactionType={property.transaction_type} />
          </aside>
        </div>
      </div>
    </div>
  );
}

