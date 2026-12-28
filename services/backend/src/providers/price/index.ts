import { livePriceProvider } from "./live-price-provider.js";
import {
  metalpriceApiConfigured,
  metalpriceApiProvider,
  metalpriceApiStub,
} from "./metalprice-api.stub.js";
import {
  metalsApiConfigured,
  metalsApiProvider,
  metalsApiStub,
} from "./metals-api.stub.js";
import { mockPriceProvider } from "./mock-price-provider.js";
import { createResilientPriceProvider } from "./resilient-price-provider.js";
import type { PriceProvider } from "./types.js";

export type { MetalQuote, PreciousMetal, PriceProvider, QuoteCurrency } from "./types.js";
export { TROY_OUNCE_GRAMS } from "./types.js";
export { mockPriceProvider } from "./mock-price-provider.js";
export { livePriceProvider } from "./live-price-provider.js";
export { metalsApiStub, metalsApiProvider, metalsApiConfigured } from "./metals-api.stub.js";
export {
  metalpriceApiStub,
  metalpriceApiProvider,
  metalpriceApiConfigured,
} from "./metalprice-api.stub.js";
export { createResilientPriceProvider } from "./resilient-price-provider.js";

/**
 * Default is the practice mock.
 * - PRICE_PROVIDER=live -> gold-api.com + open.er-api.com
 * - PRICE_PROVIDER=metals_api -> Metals-API (throws NOT_CONFIGURED if key missing)
 * - PRICE_PROVIDER=metalprice_api -> MetalpriceAPI (throws NOT_CONFIGURED if key missing)
 * - PRICE_PROVIDER=commercial -> Resilient primary/secondary failover with 1.5% deviation circuit breaker
 */
export function getPriceProvider(): PriceProvider {
  const which = (process.env.PRICE_PROVIDER ?? "mock").toLowerCase().trim();
  if (which === "live") return livePriceProvider;
  if (which === "metals_api") {
    return metalsApiConfigured() ? metalsApiProvider : metalsApiStub;
  }
  if (which === "metalprice_api") {
    return metalpriceApiConfigured() ? metalpriceApiProvider : metalpriceApiStub;
  }
  if (which === "commercial") {
    const primary = metalsApiConfigured()
      ? metalsApiProvider
      : metalpriceApiConfigured()
        ? metalpriceApiProvider
        : metalsApiStub;
    const secondary =
      primary === metalsApiProvider && metalpriceApiConfigured()
        ? metalpriceApiProvider
        : livePriceProvider;
    return createResilientPriceProvider(primary, secondary);
  }
  return mockPriceProvider;
}
