"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { formatEurFromCents, tSparen } from "@/lib/sparen/copy";
import { evaluateMonthlySachbezug } from "@/lib/sparen/sachbezug";
import { Field, InterestNote, SparenHero, SparenSection } from "./SparenShell";

export function EmployeeBenefitChecker() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const [other, setOther] = useState("0");
  const [planned, setPlanned] = useState("50");

  const result = useMemo(
    () => evaluateMonthlySachbezug({ otherBenefitsEur: other, plannedEur: planned }),
    [other, planned],
  );

  const error = !result.ok ? (result.error === "negative" ? c.negative : c.invalid) : undefined;

  return (
    <>
      <SparenHero title={c.employeePageTitle} lead={c.employeePageLead} />
      <SparenSection>
        <Reveal>
          <p className="max-w-2xl text-sm text-muted">{c.noSalarySwap}</p>
          <div className="mt-8 grid max-w-xl gap-5">
            <Field id="sachbezug-other" label={c.otherBenefits} value={other} onChange={setOther} error={error} />
            <Field id="sachbezug-planned" label={c.planned} value={planned} onChange={setPlanned} />
          </div>
          {result.ok ? (
            <div className="mt-10 max-w-xl">
              <dl className="grid gap-4 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{c.monthTotal}</dt>
                  <dd className="font-bold text-heading">{formatEurFromCents(result.totalCents, locale)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{c.remaining}</dt>
                  <dd className="font-bold text-heading">
                    {formatEurFromCents(result.remainingCents, locale)}
                  </dd>
                </div>
              </dl>
              <p className="mt-6 text-sm leading-relaxed text-heading" role="status">
                {result.withinLimit ? c.within : c.blocked}
              </p>
            </div>
          ) : null}
          <Link
            href="/for-business/payroll/"
            className="mt-8 inline-flex min-h-11 items-center rounded-full bg-navy px-7 py-3 text-sm font-bold text-white"
          >
            {c.employerLink}
          </Link>
          <InterestNote />
        </Reveal>
      </SparenSection>
    </>
  );
}
