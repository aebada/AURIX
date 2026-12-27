/** Monthly Sachbezug Freigrenze. Qualifying in-kind benefits count together. */

export const SACHBEZUG_FREIGRENZE_CENTS = 5000;

export interface SachbezugInput {
  otherBenefitsEur: string;
  plannedEur: string;
}

export interface SachbezugResult {
  ok: true;
  otherCents: number;
  plannedCents: number;
  totalCents: number;
  remainingCents: number;
  withinLimit: boolean;
}

export interface SachbezugError {
  ok: false;
  error: "invalid" | "negative";
}

function parseEuroToCents(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const negative = normalized.startsWith("-");
  const [whole, frac = ""] = normalized.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

export function evaluateMonthlySachbezug(
  input: SachbezugInput,
): SachbezugResult | SachbezugError {
  const otherCents = parseEuroToCents(input.otherBenefitsEur);
  const plannedCents = parseEuroToCents(input.plannedEur);
  if (otherCents === null || plannedCents === null) return { ok: false, error: "invalid" };
  if (otherCents < 0 || plannedCents < 0) return { ok: false, error: "negative" };
  const totalCents = otherCents + plannedCents;
  const withinLimit = totalCents <= SACHBEZUG_FREIGRENZE_CENTS;
  return {
    ok: true,
    otherCents,
    plannedCents,
    totalCents,
    remainingCents: Math.max(0, SACHBEZUG_FREIGRENZE_CENTS - totalCents),
    withinLimit,
  };
}
