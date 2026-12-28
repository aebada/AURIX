/**
 * Commercial Metals-API quote adapter (LBMA-referenced).
 * Throws NOT_CONFIGURED until METALS_API_KEY is set.
 */

import type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";
import { TROY_OUNCE_GRAMS } from "./types.js";

const METALS_API_URL = "https://metals-api.com/api/latest";

export function metalsApiConfigured(): boolean {
  return Boolean(process.env.METALS_API_KEY?.trim());
}

async function fetchMetalsApiQuotes(quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote[]> {
  const apiKey = process.env.METALS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("NOT_CONFIGURED: set METALS_API_KEY to enable Metals-API quote adapter");
  }

  const url = `${METALS_API_URL}?access_key=${encodeURIComponent(apiKey)}&base=${quoteCurrency}&symbols=XAU,XAG`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    throw new Error(`metals_api_http_${res.status}`);
  }
  const payload = (await res.json()) as {
    success?: boolean;
    timestamp?: number;
    rates?: { XAU?: number; XAG?: number };
  };
  if (!payload?.success || !payload.rates?.XAU || !payload.rates?.XAG) {
    throw new Error("metals_api_invalid_payload");
  }

  // Metals-API with base=EUR|USD returns XAU/XAG as troy ounces per 1 unit of base currency
  const asOf = payload.timestamp
    ? new Date(payload.timestamp * 1000).toISOString()
    : new Date().toISOString();

  const build = (metal: PreciousMetal, rate: number): MetalQuote => {
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error(`metals_api_invalid_rate_${metal}`);
    }
    const pricePerOunce = 1 / rate;
    const pricePerGram = pricePerOunce / TROY_OUNCE_GRAMS;
    return {
      metal,
      pricePerOunce: Number(pricePerOunce.toFixed(4)),
      pricePerGram: Number(pricePerGram.toFixed(6)),
      quoteCurrency,
      asOf,
      kind: "indicative_spot",
      reference: "LBMA",
      source: "metals-api.com",
      liveCustody: false,
    };
  };

  return [build("gold", payload.rates.XAU), build("silver", payload.rates.XAG)];
}

export const metalsApiProvider: PriceProvider = {
  id: "metals-api.com",
  async getQuote(metal: PreciousMetal, quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote> {
    const quotes = await fetchMetalsApiQuotes(quoteCurrency);
    const match = quotes.find((q) => q.metal === metal);
    if (!match) throw new Error(`metals_api_missing_${metal}`);
    return match;
  },
  async getQuotes(quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote[]> {
    return fetchMetalsApiQuotes(quoteCurrency);
  },
};

export const metalsApiStub: PriceProvider = {
  id: "metals_api_stub",

  async getQuote(_metal: PreciousMetal, _quoteCurrency?: QuoteCurrency): Promise<MetalQuote> {
    throw new Error("NOT_CONFIGURED: set METALS_API_KEY to enable Metals-API quote adapter");
  },

  async getQuotes(_quoteCurrency?: QuoteCurrency): Promise<MetalQuote[]> {
    throw new Error("NOT_CONFIGURED: set METALS_API_KEY to enable Metals-API quote adapter");
  },
};
