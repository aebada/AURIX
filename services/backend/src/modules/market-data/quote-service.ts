import { randomUUID } from "node:crypto";
import { type Asset } from "../../data/mock-db.js";
import { ApiError } from "../../middleware/error-handler.js";

export interface PriceQuote {
  quoteId: string;
  asset: "GOLD" | "SILVER";
  side: "buy" | "sell";
  pricePerUnitUsd: number;
  spreadPct: number;
  createdAt: string;
  expiresAt: string;
}

const DEFAULT_SPOT_PRICES: Record<"GOLD" | "SILVER", number> = {
  GOLD: 87.42,
  SILVER: 1.03,
};

const SPREAD_PCT = 0.005;
const QUOTE_TTL_MS = 30_000;

const quoteStore = new Map<string, PriceQuote>();

export function getServerSpotPriceUsdPerGram(asset: "GOLD" | "SILVER"): number {
  return DEFAULT_SPOT_PRICES[asset];
}

export function createPriceQuote(input: {
  side: "buy" | "sell";
  asset: "GOLD" | "SILVER";
}): PriceQuote {
  const now = Date.now();
  const spot = getServerSpotPriceUsdPerGram(input.asset);

  const quote: PriceQuote = {
    quoteId: `q_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
    asset: input.asset,
    side: input.side,
    pricePerUnitUsd: spot,
    spreadPct: SPREAD_PCT,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + QUOTE_TTL_MS).toISOString(),
  };

  quoteStore.set(quote.quoteId, quote);
  return quote;
}

export function consumePriceQuote(quoteId: string): PriceQuote {
  const quote = quoteStore.get(quoteId);
  if (!quote) {
    throw new ApiError(400, "Price quote not found or expired");
  }

  const now = Date.now();
  if (now > new Date(quote.expiresAt).getTime()) {
    quoteStore.delete(quoteId);
    throw new ApiError(400, "Price quote has expired. Please request a new quote.");
  }

  quoteStore.delete(quoteId);
  return quote;
}
