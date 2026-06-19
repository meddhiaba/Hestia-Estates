import type { Metadata } from "next";
import Link from "next/link";

import { buttonStyles } from "@/components/ui/Button";
import { ClientAppointments } from "@/features/appointments";
import { requireClient } from "@/features/auth/server";
import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import { composeEmailHref } from "@/lib/email";
import type { Appointment } from "@/lib/models";

export const metadata: Metadata = {
  title: "My Account",
};

// Renders the account page component.
export default async function AccountPage() {
  const me = await requireClient();

  let appointments: Appointment[] = [];
  try {
    const res = await apiFetchServer<ApiListSuccess<Appointment>>("/appointments?limit=20&page=1");
    appointments = res.data || [];
  } 
  catch {
    appointments = [];
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-10">
      <div className="flex flex-col gap-6">
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-[radial-gradient(ellipse_at_top,rgba(85,107,87,.14),transparent_56%),radial-gradient(ellipse_at_75%_25%,rgba(184,111,82,.15),transparent_58%)] p-6 shadow-sm">
          <div className="pointer-events-none absolute -left-14 top-8 h-32 w-32 rounded-[2.5rem] bg-brand/10 blur-xl" />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-36 w-36 rounded-[2.5rem] bg-brand-2/15 blur-xl" />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3 py-1 text-sm text-muted backdrop-blur">
                <span className="grid size-6 place-items-center rounded-full bg-brand text-xs text-white">
                  <i className="fa-solid fa-house" aria-hidden="true" />
                </span>
                Hestia client account
              </div>
              <h1 className="font-heading text-4xl tracking-tight text-foreground">
                {me.first_name} {me.last_name}
              </h1>
              <p className="text-sm text-muted">
                Keep your visit bookings clear, simple, and synced with your Hestia advisor.
              </p>
            </div>
            <div className="grid size-14 place-items-center rounded-2xl bg-brand/10 text-brand">
              <i className="fa-solid fa-user" aria-hidden="true" />
            </div>
          </div>

          <div className="relative mt-5 grid gap-3 text-sm text-muted sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-border bg-surface/85 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-muted">Email</div>
              <div className="mt-1 font-medium text-foreground">
                {me.email ? (
                  <a
                    href={composeEmailHref({
                      to: me.email,
                      subject: "Your Hestia account",
                      body: `Hello ${me.first_name},\n\n`,
                      preferGmail: true,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all hover:underline"
                  >
                    {me.email}
                  </a>
                ) : (
                  "N/A"
                )}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface/85 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-muted">Phone</div>
              <div className="mt-1 font-medium text-foreground">{me.phone || "N/A"}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface/85 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-muted">Telegram ID</div>
              <div className="mt-1 font-medium text-foreground">{me.telegram_id || "N/A"}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface/85 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-muted">Client ID</div>
              <div className="mt-1 truncate font-medium text-foreground">{me.id}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface/85 px-4 py-3">
              <div className="text-xs uppercase tracking-wide text-muted">Visits tracked</div>
              <div className="mt-1 font-medium text-foreground">{appointments.length}</div>
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-brand-2/10 text-brand-2">
                  <i className="fa-solid fa-calendar-check" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Your appointments</h2>
                  <p className="text-sm text-muted">Review, track, and cancel upcoming visits from here.</p>
                </div>
              </div>
              <Link
                href="/client-portal/dashboard#feedback"
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                Feedback zone <i className="fa-solid fa-comment-dots" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <ClientAppointments initial={appointments} />
        </section>
      </div>
    </div>
  );
}
