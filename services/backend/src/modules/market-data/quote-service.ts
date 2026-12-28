import { randomUUID } from "node:crypto";
import { ApiError } from "../../middleware/error-handler.js";
import {
  getPriceProvider,
  type PreciousMetal,
  type QuoteCurrency,
} from "../../providers/price/index.js";

export interface PriceQuote {
  quoteId: string;
  asset: "GOLD" | "SILVER";
  side: "buy" | "sell";
  currency: QuoteCurrency;
  pricePerGram: number;
  /** @deprecated Alias kept for backwards compatibility; equals pricePerGram in `currency`. */
  pricePerUnitUsd: number;
  spreadPct: number;
  source: string;
  kind: "practice_indicative" | "indicative_spot";
  createdAt: string;
  expiresAt: string;
}

export interface LiveSpotQuote {
  pricePerGram: number;
  currency: QuoteCurrency;
  asOf: string;
  source: string;
  kind: "practice_indicative" | "indicative_spot";
}

const SPREAD_PCT = 0.005;
const QUOTE_TTL_MS = 30_000;
const MAX_QUOTE_AGE_MS = 60_000;

const quoteStore = new Map<string, PriceQuote>();

function toPreciousMetal(asset: "GOLD" | "SILVER"): PreciousMetal {
  return asset === "GOLD" ? "gold" : "silver";
}

/**
 * Resolves the authoritative server-side spot price per gram from the configured
 * PriceProvider. Fails closed with HTTP 503 if the provider errors, returns an
 * invalid price, or returns a quote older than MAX_QUOTE_AGE_MS (60s).
 * Never silently falls back to hardcoded 80 EUR/g or 87.42 USD/g.
 */
export async function getLiveSpotPricePerGram(
  asset: "GOLD" | "SILVER",
  currency: QuoteCurrency = "EUR",
): Promise<LiveSpotQuote> {
  const provider = getPriceProvider();
  let quote;
  try {
    quote = await provider.getQuote(toPreciousMetal(asset), currency);
  } catch {
    throw new ApiError(503, "Live metal price unavailable — execution halted");
  }

  if (
    !quote ||
    typeof quote.pricePerGram !== "number" ||
    !Number.isFinite(quote.pricePerGram) ||
    quote.pricePerGram <= 0
  ) {
    throw new ApiError(503, "Invalid metal price quote — execution halted");
  }

  const asOfMs = new Date(quote.asOf).getTime();
  if (!Number.isFinite(asOfMs) || Date.now() - asOfMs > MAX_QUOTE_AGE_MS) {
    throw new ApiError(503, "Live metal price quote is stale — execution halted");
  }

  return {
    pricePerGram: quote.pricePerGram,
    currency: quote.quoteCurrency,
    asOf: quote.asOf,
    source: quote.source,
    kind: quote.kind,
  };
}

export async function createPriceQuote(input: {
  side: "buy" | "sell";
  asset: "GOLD" | "SILVER";
  currency?: QuoteCurrency;
}): Promise<PriceQuote> {
  const currency = input.currency ?? "EUR";
  const live = await getLiveSpotPricePerGram(input.asset, currency);
  const now = Date.now();

  const quote: PriceQuote = {
    quoteId: `q_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
    asset: input.asset,
    side: input.side,
    currency,
    pricePerGram: live.pricePerGram,
    pricePerUnitUsd: live.pricePerGram,
    spreadPct: SPREAD_PCT,
    source: live.source,
    kind: live.kind,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + QUOTE_TTL_MS).toISOString(),
  };

  quoteStore.set(quote.quoteId, quote);
  return quote;
}

export function consumePriceQuote(
  quoteId: string,
  expectedCurrency?: QuoteCurrency,
): PriceQuote {
  const quote = quoteStore.get(quoteId);
  if (!quote) {
    throw new ApiError(400, "Price quote not found or expired");
  }

  const now = Date.now();
  if (now > new Date(quote.expiresAt).getTime()) {
    quoteStore.delete(quoteId);
    throw new ApiError(400, "Price quote has expired. Please request a new quote.");
  }

  if (expectedCurrency && quote.currency !== expectedCurrency) {
    throw new ApiError(
      400,
      `Price quote currency mismatch (quote is ${quote.currency}, order is ${expectedCurrency})`,
    );
  }

  quoteStore.delete(quoteId);
  return quote;
}
