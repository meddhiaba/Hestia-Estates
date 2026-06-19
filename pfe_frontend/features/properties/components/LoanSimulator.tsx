"use client";

import { useMemo, useState } from "react";

import { formatCurrencyTND } from "@/lib/format";
import type { PropertyTransactionType } from "@/lib/models";

type Mode = "loan" | "rent";

// Handles to number.
function toNumber(value: string, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// Renders the result stat card component.
function ResultStatCard({
  label,
  value,
  note,
  emphasize = false,
}: {
  label: string;
  value: string;
  note?: string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border bg-surface p-4 shadow-sm ${
        emphasize ? "border-brand/35 ring-1 ring-brand/15" : "border-border"
      }`}
    >
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</div>
      <div className="mt-2 text-[clamp(1.5rem,2.8vw,2rem)] font-semibold leading-tight tabular-nums text-foreground">
        {value}
      </div>
      {note ? <div className="mt-2 text-xs leading-relaxed text-muted">{note}</div> : null}
    </div>
  );
}

// Renders the loan simulator component.
export default function LoanSimulator({
  price,
  transactionType,
}: {
  price: string | number;
  transactionType: PropertyTransactionType;
}) {
  const numericPrice = useMemo(() => toNumber(String(price), 0), [price]);
  const defaultMode: Mode = transactionType === "RENT" ? "rent" : "loan";

  const [mode, setMode] = useState<Mode>(defaultMode);
  const [amount, setAmount] = useState<number>(numericPrice || 0);
  const [downPayment, setDownPayment] = useState<number>(Math.round((numericPrice || 0) * 0.2));
  const [rate, setRate] = useState<number>(6.5);
  const [years, setYears] = useState<number>(20);

  const [depositMonths, setDepositMonths] = useState<number>(2);
  const [agencyMonths, setAgencyMonths] = useState<number>(1);

  const loanResult = useMemo(() => {
    const safeAmount = Math.max(0, amount);
    const safeDownPayment = Math.min(Math.max(0, downPayment), safeAmount);
    const principal = Math.max(0, safeAmount - safeDownPayment);
    const monthlyRate = rate / 100 / 12;
    const months = Math.max(1, years * 12);

    if (monthlyRate <= 0) {
      const monthly = principal / months;
      return {
        principal,
        downPayment: safeDownPayment,
        monthly,
        total: principal,
        interest: 0,
        incomeHint: monthly * 3,
      };
    }

    const pow = Math.pow(1 + monthlyRate, months);
    // Handles monthly.
    const monthly = (principal * monthlyRate * pow) / (pow - 1);
    const total = monthly * months;
    return {
      principal,
      downPayment: safeDownPayment,
      monthly,
      total,
      interest: total - principal,
      incomeHint: monthly * 3,
    };
  }, [amount, downPayment, rate, years]);

  const rentResult = useMemo(() => {
    const monthly = Math.max(0, amount);
    const deposit = monthly * Math.max(0, depositMonths);
    const agency = monthly * Math.max(0, agencyMonths);
    const upfront = deposit + agency;
    const incomeHint = monthly * 3;
    return { monthly, deposit, agency, upfront, incomeHint };
  }, [amount, depositMonths, agencyMonths]);

  const inputClassName =
    "h-11 w-full min-w-0 rounded-xl border border-border/80 bg-background px-3 text-sm text-foreground shadow-sm outline-none transition focus:border-brand/40 focus:ring-2 focus:ring-brand/20";

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-[linear-gradient(145deg,rgba(85,107,87,0.09),rgba(184,111,82,0.10))] p-5">
      <div className="rounded-2xl border border-border bg-surface/95 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">
              <i className="fa-solid fa-calculator text-brand" aria-hidden="true" />
              Financial estimate tool
            </div>
            <h2 className="mt-3 font-heading text-2xl text-foreground">Loan & Rent Simulator</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Use this simulator to estimate monthly loan installments or rental upfront costs. It helps visitors
              understand budget before booking a visit.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode("loan")}
              className={`rounded-lg px-3 py-1.5 ${mode === "loan" ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}
            >
              <i className="fa-solid fa-building-columns mr-1" aria-hidden="true" />
              Loan
            </button>
            <button
              type="button"
              onClick={() => setMode("rent")}
              className={`rounded-lg px-3 py-1.5 ${mode === "rent" ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}
            >
              <i className="fa-solid fa-key mr-1" aria-hidden="true" />
              Rent
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-border bg-surface-2/70 px-4 py-3 text-sm text-muted">
          {mode === "loan" ? (
            <p>
              <strong className="text-foreground">What to enter:</strong> property price, your down payment, annual
              interest rate from your bank, and loan duration in years.
            </p>
          ) : (
            <p>
              <strong className="text-foreground">What to enter:</strong> monthly rent, security deposit in months,
              and agency fee in months based on your agreement.
            </p>
          )}
        </div>

        <div className="mt-4 grid gap-3 text-sm">
          <label className="grid gap-1.5">
            <span className="font-medium text-foreground">
              {mode === "loan" ? "Property price (TND)" : "Monthly rent (TND)"}
            </span>
            <input
              type="number"
              min={0}
              value={Number.isFinite(amount) ? amount : 0}
              onChange={(e) => setAmount(toNumber(e.target.value))}
              className={inputClassName}
            />
            <span className="text-xs text-muted">
              {mode === "loan"
                ? "Tip: Start with the listing price, then adjust if you plan to negotiate."
                : "Tip: Use the exact monthly amount written in the listing or contract draft."}
            </span>
          </label>

          {mode === "loan" ? (
            <>
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))]">
                <label className="grid min-w-0 gap-1.5">
                  <span className="font-medium text-foreground">Down payment (TND)</span>
                  <input
                    type="number"
                    min={0}
                    value={Number.isFinite(downPayment) ? downPayment : 0}
                    onChange={(e) => setDownPayment(toNumber(e.target.value))}
                    className={inputClassName}
                  />
                  <span className="text-xs text-muted">Common range: 10% to 30% of property price.</span>
                </label>
                <label className="grid min-w-0 gap-1.5">
                  <span className="font-medium text-foreground">Annual interest rate (%)</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    value={Number.isFinite(rate) ? rate : 0}
                    onChange={(e) => setRate(toNumber(e.target.value, 6.5))}
                    className={inputClassName}
                  />
                  <span className="text-xs text-muted">Use your bank quote. Example: 6.5% or 7.2%.</span>
                </label>
              </div>

              <label className="grid gap-1.5">
                <span className="font-medium text-foreground">Duration (years)</span>
                <input
                  type="number"
                  min={1}
                  value={Number.isFinite(years) ? years : 1}
                  onChange={(e) => setYears(toNumber(e.target.value, 20))}
                  className={inputClassName}
                />
                <span className="text-xs text-muted">
                  Longer duration lowers monthly payment but increases total interest paid.
                </span>
              </label>

              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))]">
                <ResultStatCard
                  label="Estimated monthly payment"
                  value={formatCurrencyTND(loanResult.monthly)}
                  emphasize
                />
                <ResultStatCard
                  label="Income comfort line"
                  value={formatCurrencyTND(loanResult.incomeHint)}
                  note="Rule of thumb: payment should stay under 33% of income."
                />
                <ResultStatCard label="Total paid over loan" value={formatCurrencyTND(loanResult.total)} />
                <ResultStatCard label="Total interest" value={formatCurrencyTND(loanResult.interest)} />
              </div>

              <div className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-xs text-muted">
                Loan amount financed: <strong className="text-foreground">{formatCurrencyTND(loanResult.principal)}</strong>{" "}
                after down payment of <strong className="text-foreground">{formatCurrencyTND(loanResult.downPayment)}</strong>.
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))]">
                <label className="grid min-w-0 gap-1.5">
                  <span className="font-medium text-foreground">Deposit (months)</span>
                  <input
                    type="number"
                    min={0}
                    value={Number.isFinite(depositMonths) ? depositMonths : 0}
                    onChange={(e) => setDepositMonths(toNumber(e.target.value, 2))}
                    className={inputClassName}
                  />
                  <span className="text-xs text-muted">Often 1-3 months depending on the agreement.</span>
                </label>
                <label className="grid min-w-0 gap-1.5">
                  <span className="font-medium text-foreground">Agency fee (months)</span>
                  <input
                    type="number"
                    min={0}
                    value={Number.isFinite(agencyMonths) ? agencyMonths : 0}
                    onChange={(e) => setAgencyMonths(toNumber(e.target.value, 1))}
                    className={inputClassName}
                  />
                  <span className="text-xs text-muted">Set to 0 if no agency fee applies in your case.</span>
                </label>
              </div>

              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))]">
                <ResultStatCard label="Monthly rent" value={formatCurrencyTND(rentResult.monthly)} emphasize />
                <ResultStatCard
                  label="Income comfort line"
                  value={formatCurrencyTND(rentResult.incomeHint)}
                  note="Rule of thumb: rent should stay under 33% of income."
                />
                <ResultStatCard label="Security deposit" value={formatCurrencyTND(rentResult.deposit)} />
                <ResultStatCard label="Agency fee" value={formatCurrencyTND(rentResult.agency)} />
              </div>

              <div className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-foreground">Estimated upfront total</span>
                  <span className="text-lg font-semibold text-foreground">{formatCurrencyTND(rentResult.upfront)}</span>
                </div>
                <div className="mt-1 text-xs text-muted">Upfront total = deposit + agency fee (utilities not included).</div>
              </div>
            </>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-border bg-surface-2/70 p-4 text-xs text-muted">
          <div className="font-semibold text-foreground">Important notes</div>
          <ul className="mt-2 grid gap-1.5">
            <li>Results are estimates for guidance and are not a bank or legal offer.</li>
            <li>Loan simulation does not include insurance, taxes, notary, and processing fees.</li>
            <li>Rent simulation does not include utilities, maintenance, or service charges.</li>
            <li>For a final plan, confirm terms with your bank, landlord, and Hestia advisor.</li>
          </ul>
        </div>
      </div>

      <div className="mt-3 px-1 text-xs text-muted">
        Need help using this tool? Start with listing values, then test 2-3 scenarios to compare affordability.
      </div>
    </section>
  );
}
