import { livePriceProvider } from "./live-price-provider.js";
import { metalpriceApiConfigured, metalpriceApiStub } from "./metalprice-api.stub.js";
import { metalsApiConfigured, metalsApiStub } from "./metals-api.stub.js";
import { mockPriceProvider } from "./mock-price-provider.js";
import type { PriceProvider } from "./types.js";

export type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";
export { TROY_OUNCE_GRAMS } from "./types.js";
export { mockPriceProvider } from "./mock-price-provider.js";
export { livePriceProvider } from "./live-price-provider.js";
export { metalsApiStub, metalsApiConfigured } from "./metals-api.stub.js";
export { metalpriceApiStub, metalpriceApiConfigured } from "./metalprice-api.stub.js";

/**
 * Default is the practice mock. Set PRICE_PROVIDER=live for gold-api.com.
 * Optional quote-only stubs (metals_api / metalprice_api) throw NOT_CONFIGURED
 * until keys exist — do not block release on vendor reply.
 * Price ≠ custody: RESERVE_LIVE stays independent.
 * Routes should fall back to mock if the live fetch fails.
 */
export function getPriceProvider(): PriceProvider {
  const which = (process.env.PRICE_PROVIDER ?? "mock").toLowerCase().trim();
  if (which === "live") return livePriceProvider;
  if (which === "metals_api") {
    return metalsApiConfigured() ? metalsApiStub : metalsApiStub;
  }
  if (which === "metalprice_api") {
    return metalpriceApiConfigured() ? metalpriceApiStub : metalpriceApiStub;
  }
  return mockPriceProvider;
}
