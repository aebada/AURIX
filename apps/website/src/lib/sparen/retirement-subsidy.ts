/** Simplified 2027 Altersvorsorgedepot subsidy scenario. Not a promise. */

export interface RetirementInput {
  monthlyEur: string;
  children: string;
}

export interface RetirementResult {
  ok: true;
  annualCents: number;
  belowMinimum: boolean;
  basicSubsidyCents: number;
  childSubsidyCents: number;
  combinedCents: number;
  outOfScope: boolean;
}

export interface RetirementError {
  ok: false;
  error: "invalid" | "negative";
}

function parseDecimal(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function estimateRetirementSubsidy(
  input: RetirementInput,
): RetirementResult | RetirementError {
  const monthly = parseDecimal(input.monthlyEur);
  const childrenN = parseDecimal(input.children);
  if (monthly === null || childrenN === null) return { ok: false, error: "invalid" };
  if (monthly < 0 || childrenN < 0) return { ok: false, error: "negative" };

  const annualCents = Math.round(monthly * 12 * 100);
  const children = Math.floor(childrenN);
  const belowMinimum = annualCents < 12000;
  const outOfScope = annualCents > 684000;

  let basic = 0;
  if (!belowMinimum && !outOfScope) {
    const first = Math.min(annualCents, 36000);
    const second = Math.min(Math.max(annualCents - 36000, 0), 144000);
    basic = Math.min(Math.round(first * 0.5) + Math.round(second * 0.25), 54000);
  }

  const child = belowMinimum || outOfScope ? 0 : Math.min(annualCents, 30000) * children;

  return {
    ok: true,
    annualCents,
    belowMinimum,
    basicSubsidyCents: belowMinimum || outOfScope ? 0 : basic,
    childSubsidyCents: child,
    combinedCents: (belowMinimum || outOfScope ? 0 : basic) + child,
    outOfScope,
  };
}
