/**
 * Quote-only MetalpriceAPI adapter hook.
 * Throws NOT_CONFIGURED until METALPRICE_API_KEY is set — does not block release.
 */

import type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";

export const metalpriceApiStub: PriceProvider = {
  id: "metalprice_api_stub",

  async getQuote(_metal: PreciousMetal, _quoteCurrency?: QuoteCurrency): Promise<MetalQuote> {
    throw new Error("NOT_CONFIGURED: set METALPRICE_API_KEY to enable MetalpriceAPI quote adapter");
  },

  async getQuotes(_quoteCurrency?: QuoteCurrency): Promise<MetalQuote[]> {
    throw new Error("NOT_CONFIGURED: set METALPRICE_API_KEY to enable MetalpriceAPI quote adapter");
  },
};

export function metalpriceApiConfigured(): boolean {
  return Boolean(process.env.METALPRICE_API_KEY?.trim());
}
