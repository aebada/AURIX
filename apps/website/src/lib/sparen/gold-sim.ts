/** Integer-cent gold savings simulator. No assumed return. */

export interface GoldSimInput {
  monthlyEur: string;
  months: string;
  eurPerGram: string;
  buySpreadPct: string;
  extraFeesEur: string;
}

export interface GoldSimResult {
  ok: true;
  months: number;
  monthlyCents: number;
  grossCents: number;
  spreadCents: number;
  extraFeesCents: number;
  netForMetalCents: number;
  gramsMilli: number;
}

export interface GoldSimError {
  ok: false;
  error: "invalid" | "negative" | "fees_exceed";
}

function parseDecimal(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function simulateGoldSavings(input: GoldSimInput): GoldSimResult | GoldSimError {
  const monthly = parseDecimal(input.monthlyEur);
  const monthsN = parseDecimal(input.months);
  const price = parseDecimal(input.eurPerGram);
  const spread = parseDecimal(input.buySpreadPct);
  const fees = parseDecimal(input.extraFeesEur);
  if (monthly === null || monthsN === null || price === null || spread === null || fees === null) {
    return { ok: false, error: "invalid" };
  }
  if (monthly < 0 || monthsN < 0 || price < 0 || spread < 0 || fees < 0) {
    return { ok: false, error: "negative" };
  }
  const months = Math.floor(monthsN);
  const monthlyCents = Math.round(monthly * 100);
  const extraFeesCents = Math.round(fees * 100);
  const grossCents = monthlyCents * months;
  const spreadCents = Math.round(grossCents * (spread / 100));
  const netForMetalCents = grossCents - spreadCents - extraFeesCents;
  if (netForMetalCents < 0) return { ok: false, error: "fees_exceed" };
  const grams = price === 0 ? 0 : netForMetalCents / 100 / price;
  return {
    ok: true,
    months,
    monthlyCents,
    grossCents,
    spreadCents,
    extraFeesCents,
    netForMetalCents,
    gramsMilli: Math.round(grams * 1000),
  };
}

export function formatGramsMilli(gramsMilli: number, locale: string): string {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(gramsMilli / 1000);
}
