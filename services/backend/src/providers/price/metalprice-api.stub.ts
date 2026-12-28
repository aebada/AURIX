/**
 * Commercial MetalpriceAPI quote adapter (LBMA-referenced).
 * Throws NOT_CONFIGURED until METALPRICE_API_KEY is set.
 */

import type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";
import { TROY_OUNCE_GRAMS } from "./types.js";

const METALPRICE_API_URL = "https://api.metalpriceapi.com/v1/latest";

export function metalpriceApiConfigured(): boolean {
  return Boolean(process.env.METALPRICE_API_KEY?.trim());
}

async function fetchMetalpriceApiQuotes(quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote[]> {
  const apiKey = process.env.METALPRICE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("NOT_CONFIGURED: set METALPRICE_API_KEY to enable MetalpriceAPI quote adapter");
  }

  const url = `${METALPRICE_API_URL}?api_key=${encodeURIComponent(apiKey)}&base=${quoteCurrency}&currencies=XAU,XAG`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    throw new Error(`metalprice_api_http_${res.status}`);
  }
  const payload = (await res.json()) as {
    success?: boolean;
    timestamp?: number;
    rates?: { XAU?: number; XAG?: number };
  };
  if (!payload?.success || !payload.rates?.XAU || !payload.rates?.XAG) {
    throw new Error("metalprice_api_invalid_payload");
  }

  const asOf = payload.timestamp
    ? new Date(payload.timestamp * 1000).toISOString()
    : new Date().toISOString();

  const build = (metal: PreciousMetal, rate: number): MetalQuote => {
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error(`metalprice_api_invalid_rate_${metal}`);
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
      source: "metalpriceapi.com",
      liveCustody: false,
    };
  };

  return [build("gold", payload.rates.XAU), build("silver", payload.rates.XAG)];
}

export const metalpriceApiProvider: PriceProvider = {
  id: "metalpriceapi.com",
  async getQuote(metal: PreciousMetal, quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote> {
    const quotes = await fetchMetalpriceApiQuotes(quoteCurrency);
    const match = quotes.find((q) => q.metal === metal);
    if (!match) throw new Error(`metalprice_api_missing_${metal}`);
    return match;
  },
  async getQuotes(quoteCurrency: QuoteCurrency = "EUR"): Promise<MetalQuote[]> {
    return fetchMetalpriceApiQuotes(quoteCurrency);
  },
};

export const metalpriceApiStub: PriceProvider = {
  id: "metalprice_api_stub",

  async getQuote(_metal: PreciousMetal, _quoteCurrency?: QuoteCurrency): Promise<MetalQuote> {
    throw new Error("NOT_CONFIGURED: set METALPRICE_API_KEY to enable MetalpriceAPI quote adapter");
  },

  async getQuotes(_quoteCurrency?: QuoteCurrency): Promise<MetalQuote[]> {
    throw new Error("NOT_CONFIGURED: set METALPRICE_API_KEY to enable MetalpriceAPI quote adapter");
  },
};
