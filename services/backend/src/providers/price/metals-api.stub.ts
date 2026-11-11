/**
 * Quote-only Metals-API adapter hook.
 * Throws NOT_CONFIGURED until METALS_API_KEY is set — does not block release.
 */

import type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";

export const metalsApiStub: PriceProvider = {
  id: "metals_api_stub",

  async getQuote(_metal: PreciousMetal, _quoteCurrency?: QuoteCurrency): Promise<MetalQuote> {
    throw new Error("NOT_CONFIGURED: set METALS_API_KEY to enable Metals-API quote adapter");
  },

  async getQuotes(_quoteCurrency?: QuoteCurrency): Promise<MetalQuote[]> {
    throw new Error("NOT_CONFIGURED: set METALS_API_KEY to enable Metals-API quote adapter");
  },
};

export function metalsApiConfigured(): boolean {
  return Boolean(process.env.METALS_API_KEY?.trim());
}
