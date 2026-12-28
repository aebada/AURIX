import type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";

const DEFAULT_MAX_DEVIATION_PCT = 0.015; // 1.5% circuit breaker

function assertWithinDeviation(
  primary: MetalQuote,
  secondary: MetalQuote,
  maxDeviationPct: number,
): void {
  if (primary.pricePerGram <= 0 || secondary.pricePerGram <= 0) {
    throw new Error("PRICE_DEVIATION_HALT: non-positive quote");
  }
  const diffRatio =
    Math.abs(primary.pricePerGram - secondary.pricePerGram) / primary.pricePerGram;
  if (diffRatio > maxDeviationPct) {
    throw new Error(
      `PRICE_DEVIATION_HALT: ${primary.metal} primary (${primary.pricePerGram}) vs secondary (${secondary.pricePerGram}) diverged by ${(diffRatio * 100).toFixed(2)}% > ${(maxDeviationPct * 100).toFixed(2)}%`,
    );
  }
}

/**
 * Composite PriceProvider with primary/secondary failover and deviation circuit breaker.
 * If both feeds respond and diverge by more than `maxDeviationPct` (default 1.5%),
 * throws PRICE_DEVIATION_HALT so execution endpoints fail closed with HTTP 503.
 * Never falls back to mock pricing.
 */
export function createResilientPriceProvider(
  primary: PriceProvider,
  secondary: PriceProvider,
  maxDeviationPct = Number(process.env.PRICE_MAX_DEVIATION_PCT ?? DEFAULT_MAX_DEVIATION_PCT),
): PriceProvider {
  return {
    id: `resilient(${primary.id}+${secondary.id})`,

    async getQuote(metal: PreciousMetal, quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote> {
      const [pRes, sRes] = await Promise.allSettled([
        primary.getQuote(metal, quoteCurrency),
        secondary.getQuote(metal, quoteCurrency),
      ]);

      if (pRes.status === "fulfilled" && sRes.status === "fulfilled") {
        assertWithinDeviation(pRes.value, sRes.value, maxDeviationPct);
        return pRes.value;
      }
      if (pRes.status === "fulfilled") {
        return pRes.value;
      }
      if (sRes.status === "fulfilled") {
        return sRes.value;
      }
      throw new Error("ALL_PRICE_PROVIDERS_UNAVAILABLE");
    },

    async getQuotes(quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote[]> {
      const [pRes, sRes] = await Promise.allSettled([
        primary.getQuotes(quoteCurrency),
        secondary.getQuotes(quoteCurrency),
      ]);

      if (pRes.status === "fulfilled" && sRes.status === "fulfilled") {
        for (const pq of pRes.value) {
          const sq = sRes.value.find((q) => q.metal === pq.metal);
          if (sq) {
            assertWithinDeviation(pq, sq, maxDeviationPct);
          }
        }
        return pRes.value;
      }
      if (pRes.status === "fulfilled") {
        return pRes.value;
      }
      if (sRes.status === "fulfilled") {
        return sRes.value;
      }
      throw new Error("ALL_PRICE_PROVIDERS_UNAVAILABLE");
    },
  };
}
