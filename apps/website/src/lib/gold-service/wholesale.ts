/**
 * Wholesale gold options for AURIX partners (inventory replenishment) and
 * B2B business wallets (bulk allocated buy). Not a factory/SKU marketplace —
 * standard bullion denominations with channel spreads below retail.
 */

import type { MetalType } from "./types";

export type WholesaleChannel = "partner" | "business";
export type GoldForm = "bar" | "coin" | "gram_loose";

export interface WholesaleSku {
  id: string;
  metal: MetalType;
  form: GoldForm;
  label: string;
  grams: number;
  purity: "999.9" | "999" | "916";
  /** Indicative partner replenishment spread (decimal, e.g. 0.0015 = 0.15%). */
  partnerSpreadPct: number;
  /** Indicative B2B bulk spread when buying into a company wallet. */
  businessSpreadPct: number;
  /** Minimum units per wholesale line. */
  minUnits: number;
  packHint?: string;
}

export interface WholesaleVolumeTier {
  id: string;
  channel: WholesaleChannel;
  label: string;
  minTotalGrams: number;
  /** Extra discount off the channel spread (not off metal cost). */
  spreadReliefPct: number;
  description: string;
}

export const RETAIL_SPREAD_PCT = 0.005;

export const WHOLESALE_SKUS: WholesaleSku[] = [
  {
    id: "au-coin-1g",
    metal: "gold",
    form: "coin",
    label: "1 g gold coin",
    grams: 1,
    purity: "999.9",
    partnerSpreadPct: 0.002,
    businessSpreadPct: 0.0035,
    minUnits: 10,
    packHint: "Tube of 10+",
  },
  {
    id: "au-bar-2.5g",
    metal: "gold",
    form: "bar",
    label: "2.5 g gold bar",
    grams: 2.5,
    purity: "999.9",
    partnerSpreadPct: 0.0018,
    businessSpreadPct: 0.003,
    minUnits: 8,
  },
  {
    id: "au-bar-5g",
    metal: "gold",
    form: "bar",
    label: "5 g gold bar",
    grams: 5,
    purity: "999.9",
    partnerSpreadPct: 0.0015,
    businessSpreadPct: 0.0025,
    minUnits: 4,
  },
  {
    id: "au-bar-10g",
    metal: "gold",
    form: "bar",
    label: "10 g gold bar",
    grams: 10,
    purity: "999.9",
    partnerSpreadPct: 0.0012,
    businessSpreadPct: 0.0022,
    minUnits: 2,
  },
  {
    id: "au-bar-20g",
    metal: "gold",
    form: "bar",
    label: "20 g gold bar",
    grams: 20,
    purity: "999.9",
    partnerSpreadPct: 0.001,
    businessSpreadPct: 0.002,
    minUnits: 1,
  },
  {
    id: "au-bar-50g",
    metal: "gold",
    form: "bar",
    label: "50 g gold bar",
    grams: 50,
    purity: "999.9",
    partnerSpreadPct: 0.0008,
    businessSpreadPct: 0.0018,
    minUnits: 1,
  },
  {
    id: "au-bar-100g",
    metal: "gold",
    form: "bar",
    label: "100 g gold bar",
    grams: 100,
    purity: "999.9",
    partnerSpreadPct: 0.0006,
    businessSpreadPct: 0.0015,
    minUnits: 1,
    packHint: "Vault-delivery preferred",
  },
  {
    id: "au-loose-1g",
    metal: "gold",
    form: "gram_loose",
    label: "Allocated grams (loose)",
    grams: 1,
    purity: "999.9",
    partnerSpreadPct: 0.0015,
    businessSpreadPct: 0.0025,
    minUnits: 50,
    packHint: "BPC mint path when custody is live",
  },
];

export const WHOLESALE_VOLUME_TIERS: WholesaleVolumeTier[] = [
  {
    id: "partner-standard",
    channel: "partner",
    label: "Partner standard",
    minTotalGrams: 0,
    spreadReliefPct: 0,
    description: "Certified pickup / bullion partners restocking counter inventory.",
  },
  {
    id: "partner-volume",
    channel: "partner",
    label: "Partner volume",
    minTotalGrams: 100,
    spreadReliefPct: 0.0003,
    description: "≥100 g per replenishment — tighter spread for busy corridors.",
  },
  {
    id: "partner-network",
    channel: "partner",
    label: "Partner network",
    minTotalGrams: 500,
    spreadReliefPct: 0.0005,
    description: "≥500 g — multi-location or chain replenishment.",
  },
  {
    id: "biz-bulk",
    channel: "business",
    label: "Business bulk",
    minTotalGrams: 0,
    spreadReliefPct: 0,
    description: "Company wallets buying allocated gold in bar / coin packs.",
  },
  {
    id: "biz-treasury",
    channel: "business",
    label: "Business treasury",
    minTotalGrams: 250,
    spreadReliefPct: 0.0004,
    description: "≥250 g — treasury / reserve builds for employers and merchants.",
  },
  {
    id: "biz-institutional",
    channel: "business",
    label: "Business institutional",
    minTotalGrams: 1000,
    spreadReliefPct: 0.0007,
    description: "≥1 kg — institutional practice band (live custody still gated).",
  },
];

const GOLD_EUR_PER_G = 80;

export function getWholesaleSku(id: string): WholesaleSku | undefined {
  return WHOLESALE_SKUS.find((s) => s.id === id);
}

export function goldSkus(): WholesaleSku[] {
  return WHOLESALE_SKUS.filter((s) => s.metal === "gold");
}

export function pickVolumeTier(
  channel: WholesaleChannel,
  totalGrams: number,
): WholesaleVolumeTier {
  const tiers = WHOLESALE_VOLUME_TIERS.filter((t) => t.channel === channel).sort(
    (a, b) => b.minTotalGrams - a.minTotalGrams,
  );
  return (
    tiers.find((t) => totalGrams >= t.minTotalGrams) ??
    tiers[tiers.length - 1]!
  );
}

export function channelSpreadForSku(
  sku: WholesaleSku,
  channel: WholesaleChannel,
): number {
  return channel === "partner" ? sku.partnerSpreadPct : sku.businessSpreadPct;
}

export interface WholesaleLineQuote {
  sku: WholesaleSku;
  units: number;
  grams: number;
  metalCostEur: number;
  spreadPct: number;
  spreadEur: number;
  lineTotalEur: number;
  unitAllInEur: number;
}

export interface WholesaleQuote {
  channel: WholesaleChannel;
  lines: WholesaleLineQuote[];
  totalGrams: number;
  metalCostEur: number;
  spreadEur: number;
  totalEur: number;
  blendedSpreadPct: number;
  retailSpreadEur: number;
  savingsVsRetailEur: number;
  tier: WholesaleVolumeTier;
  pricePerGramEur: number;
}

export function quoteWholesaleLines(
  channel: WholesaleChannel,
  lines: Array<{ skuId: string; units: number }>,
  pricePerGramEur: number = GOLD_EUR_PER_G,
): WholesaleQuote | { error: string } {
  const resolved: WholesaleLineQuote[] = [];
  for (const line of lines) {
    if (line.units <= 0) continue;
    const sku = getWholesaleSku(line.skuId);
    if (!sku) return { error: `Unknown SKU ${line.skuId}` };
    if (line.units < sku.minUnits) {
      return {
        error: `${sku.label} requires at least ${sku.minUnits} units (MOQ).`,
      };
    }
    const grams = sku.grams * line.units;
    const metalCostEur = Math.round(pricePerGramEur * grams * 100) / 100;
    resolved.push({
      sku,
      units: line.units,
      grams,
      metalCostEur,
      spreadPct: 0,
      spreadEur: 0,
      lineTotalEur: 0,
      unitAllInEur: 0,
    });
  }
  if (resolved.length === 0) return { error: "Add at least one wholesale line." };

  const totalGrams = resolved.reduce((s, l) => s + l.grams, 0);
  const tier = pickVolumeTier(channel, totalGrams);

  let metalCostEur = 0;
  let spreadEur = 0;
  for (const line of resolved) {
    const base = channelSpreadForSku(line.sku, channel);
    const spreadPct = Math.max(0, base - tier.spreadReliefPct);
    const lineSpread =
      Math.round(line.metalCostEur * spreadPct * 100) / 100;
    line.spreadPct = spreadPct;
    line.spreadEur = lineSpread;
    line.lineTotalEur =
      Math.round((line.metalCostEur + lineSpread) * 100) / 100;
    line.unitAllInEur =
      Math.round((line.lineTotalEur / line.units) * 100) / 100;
    metalCostEur += line.metalCostEur;
    spreadEur += lineSpread;
  }

  metalCostEur = Math.round(metalCostEur * 100) / 100;
  spreadEur = Math.round(spreadEur * 100) / 100;
  const totalEur = Math.round((metalCostEur + spreadEur) * 100) / 100;
  const retailSpreadEur =
    Math.round(metalCostEur * RETAIL_SPREAD_PCT * 100) / 100;
  const savingsVsRetailEur =
    Math.round((retailSpreadEur - spreadEur) * 100) / 100;
  const blendedSpreadPct =
    metalCostEur > 0 ? spreadEur / metalCostEur : 0;

  return {
    channel,
    lines: resolved,
    totalGrams,
    metalCostEur,
    spreadEur,
    totalEur,
    blendedSpreadPct,
    retailSpreadEur,
    savingsVsRetailEur,
    tier,
    pricePerGramEur,
  };
}

/** Default on-hand units for partner practice inventory. */
export function defaultInventoryUnits(): Record<string, number> {
  return {
    "au-coin-1g": 40,
    "au-bar-2.5g": 16,
    "au-bar-5g": 12,
    "au-bar-10g": 6,
    "au-bar-20g": 3,
    "au-bar-50g": 1,
    "au-bar-100g": 0,
    "au-loose-1g": 80,
  };
}

export function defaultLowStockAt(): Record<string, number> {
  return {
    "au-coin-1g": 20,
    "au-bar-2.5g": 8,
    "au-bar-5g": 6,
    "au-bar-10g": 3,
    "au-bar-20g": 2,
    "au-bar-50g": 1,
    "au-bar-100g": 1,
    "au-loose-1g": 50,
  };
}
