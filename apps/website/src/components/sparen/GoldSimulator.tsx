"use client";

import { useMemo, useState } from "react";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { formatEurFromCents, tSparen } from "@/lib/sparen/copy";
import { formatGramsMilli, simulateGoldSavings } from "@/lib/sparen/gold-sim";
import { Field, InterestNote, SparenHero, SparenSection } from "./SparenShell";

export function GoldSimulator() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const [monthly, setMonthly] = useState("50");
  const [months, setMonths] = useState("12");
  const [price, setPrice] = useState("100");
  const [spread, setSpread] = useState("0");
  const [fees, setFees] = useState("0");

  const result = useMemo(
    () =>
      simulateGoldSavings({
        monthlyEur: monthly,
        months,
        eurPerGram: price,
        buySpreadPct: spread,
        extraFeesEur: fees,
      }),
    [monthly, months, price, spread, fees],
  );

  const error = !result.ok
    ? result.error === "negative"
      ? c.negative
      : result.error === "fees_exceed"
        ? c.feesExceed
        : c.invalid
    : undefined;

  return (
    <>
      <SparenHero title={c.goldPageTitle} lead={c.goldPageLead} />
      <SparenSection>
        <Reveal>
          <p className="max-w-2xl text-sm text-muted">{c.goldNoBuy}</p>
          <div className="mt-8 grid max-w-xl gap-5">
            <Field id="gold-monthly" label={c.monthly} value={monthly} onChange={setMonthly} error={error} />
            <Field id="gold-months" label={c.months} value={months} onChange={setMonths} />
            <Field id="gold-price" label={c.price} value={price} onChange={setPrice} />
            <Field id="gold-spread" label={c.spread} value={spread} onChange={setSpread} />
            <Field id="gold-fees" label={c.fees} value={fees} onChange={setFees} />
          </div>
          <p className="mt-4 max-w-2xl text-sm text-muted">{c.costsNote}</p>
          {result.ok ? (
            <dl className="mt-10 grid max-w-xl gap-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{c.gross}</dt>
                <dd className="font-bold text-heading">{formatEurFromCents(result.grossCents, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{c.net}</dt>
                <dd className="font-bold text-heading">
                  {formatEurFromCents(result.netForMetalCents, locale)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-[var(--color-line)] pt-4">
                <dt className="font-bold text-heading">{c.grams}</dt>
                <dd className="font-display text-2xl text-heading">
                  {formatGramsMilli(result.gramsMilli, locale)} g
                </dd>
              </div>
            </dl>
          ) : null}
          <InterestNote />
        </Reveal>
      </SparenSection>
    </>
  );
}
