"use client";

import { useMemo, useState } from "react";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { simulateChildSavings } from "@/lib/sparen/child-save";
import { formatEurFromCents, tSparen } from "@/lib/sparen/copy";
import { Field, InterestNote, SparenHero, SparenSection } from "./SparenShell";

export function ChildSaveCalculator() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const [monthly, setMonthly] = useState("25");
  const [years, setYears] = useState("10");
  const [children, setChildren] = useState("1");

  const result = useMemo(
    () => simulateChildSavings({ monthlyEur: monthly, years, children }),
    [monthly, years, children],
  );

  const error = !result.ok
    ? result.error === "negative"
      ? c.negative
      : result.error === "zero_children"
        ? c.childZero
        : c.invalid
    : undefined;

  return (
    <>
      <SparenHero title={c.childPageTitle} lead={c.childPageLead} />
      <SparenSection>
        <Reveal>
          <div className="grid max-w-xl gap-5">
            <Field id="child-monthly" label={c.monthly} value={monthly} onChange={setMonthly} error={error} />
            <Field id="child-years" label={c.years} value={years} onChange={setYears} />
            <Field id="child-count" label={c.childCount} value={children} onChange={setChildren} />
          </div>
          {result.ok ? (
            <p className="mt-10 font-display text-4xl tracking-tight text-heading">
              {formatEurFromCents(result.totalCents, locale)}
              <span className="mt-2 block text-sm font-sans font-medium text-muted">{c.potTotal}</span>
            </p>
          ) : null}
          <InterestNote />
        </Reveal>
      </SparenSection>
    </>
  );
}
