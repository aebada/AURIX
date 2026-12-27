"use client";

import { useMemo, useState } from "react";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { formatEurFromCents, tSparen } from "@/lib/sparen/copy";
import { estimateRetirementSubsidy } from "@/lib/sparen/retirement-subsidy";
import { Field, InterestNote, SparenHero, SparenSection } from "./SparenShell";

export function RetirementCalculator() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const [monthly, setMonthly] = useState("50");
  const [children, setChildren] = useState("0");

  const result = useMemo(
    () => estimateRetirementSubsidy({ monthlyEur: monthly, children }),
    [monthly, children],
  );

  const error =
    !result.ok && result.error === "negative"
      ? c.negative
      : !result.ok
        ? c.invalid
        : undefined;

  return (
    <>
      <SparenHero title={c.retirementPageTitle} lead={c.retirementPageLead} />
      <SparenSection>
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">
            {c.exampleLabel}
          </p>
          <p className="mt-3 max-w-2xl text-sm text-muted">{c.noDob}</p>
          <div className="mt-8 grid max-w-xl gap-5">
            <Field
              id="retirement-monthly"
              label={c.monthly}
              value={monthly}
              onChange={setMonthly}
              error={error}
            />
            <Field
              id="retirement-children"
              label={c.childrenAllocated}
              value={children}
              onChange={setChildren}
            />
          </div>
          {result.ok ? (
            <dl className="mt-10 grid max-w-xl gap-4 text-sm">
              <div className="flex justify-between gap-4 border-t border-[var(--color-line)] pt-4">
                <dt className="text-muted">{c.annualOwn}</dt>
                <dd className="font-bold text-heading">{formatEurFromCents(result.annualCents, locale)}</dd>
              </div>
              {result.belowMinimum ? (
                <p className="text-sm text-heading" role="status">
                  {c.belowMin}
                </p>
              ) : null}
              {result.outOfScope ? (
                <p className="text-sm text-heading" role="status">
                  {c.outOfScope}
                </p>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{c.basicSubsidy}</dt>
                <dd className="font-bold text-heading">
                  {formatEurFromCents(result.basicSubsidyCents, locale)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{c.childSubsidy}</dt>
                <dd className="font-bold text-heading">
                  {formatEurFromCents(result.childSubsidyCents, locale)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-[var(--color-line)] pt-4">
                <dt className="font-bold text-heading">{c.combined}</dt>
                <dd className="font-display text-2xl text-heading">
                  {formatEurFromCents(result.combinedCents, locale)}
                </dd>
              </div>
            </dl>
          ) : null}
          <p className="mt-6 text-sm text-muted">{c.taxOmitted}</p>
          <InterestNote />
        </Reveal>
      </SparenSection>
    </>
  );
}
