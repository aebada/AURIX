/** Adult-funded children savings pot. No assumed return. Integer cents. */

export interface ChildSaveInput {
  monthlyEur: string;
  years: string;
  children: string;
}

export interface ChildSaveResult {
  ok: true;
  monthlyCents: number;
  months: number;
  children: number;
  totalCents: number;
}

export interface ChildSaveError {
  ok: false;
  error: "invalid" | "negative" | "zero_children";
}

function parseDecimal(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function simulateChildSavings(
  input: ChildSaveInput,
): ChildSaveResult | ChildSaveError {
  const monthly = parseDecimal(input.monthlyEur);
  const years = parseDecimal(input.years);
  const childrenN = parseDecimal(input.children);
  if (monthly === null || years === null || childrenN === null) {
    return { ok: false, error: "invalid" };
  }
  if (monthly < 0 || years < 0 || childrenN < 0) return { ok: false, error: "negative" };
  const children = Math.floor(childrenN);
  if (children < 1) return { ok: false, error: "zero_children" };
  const months = Math.floor(years * 12);
  const monthlyCents = Math.round(monthly * 100);
  return {
    ok: true,
    monthlyCents,
    months,
    children,
    totalCents: monthlyCents * months * children,
  };
}
