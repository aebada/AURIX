import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import {
  getPriceProvider,
  mockPriceProvider,
  metalsApiStub,
  metalpriceApiStub,
  TROY_OUNCE_GRAMS,
} from "../index.js";

describe("London Connectors — Task 2 PriceProvider & /market-data/prices", () => {
  const origEnv = process.env.PRICE_PROVIDER;
  afterEach(() => {
    if (origEnv === undefined) delete process.env.PRICE_PROVIDER;
    else process.env.PRICE_PROVIDER = origEnv;
  });

  it("returns LBMA-referenced mock quotes with liveCustody: false by default", async () => {
    delete process.env.PRICE_PROVIDER;
    const provider = getPriceProvider();
    expect(provider.id).toBe(mockPriceProvider.id);
    const quotes = await provider.getQuotes("EUR");
    expect(quotes).toHaveLength(2);
    for (const q of quotes) {
      expect(q.liveCustody).toBe(false);
      expect(q.reference).toBe("LBMA");
      expect(q.kind).toBe("practice_indicative");
      expect(q.pricePerGram).toBeCloseTo(q.pricePerOunce / TROY_OUNCE_GRAMS, 2);
    }
  });

  it("throws NOT_CONFIGURED on metals_api and metalprice_api stubs", async () => {
    await expect(metalsApiStub.getQuotes("EUR")).rejects.toThrow(/NOT_CONFIGURED/);
    await expect(metalpriceApiStub.getQuotes("EUR")).rejects.toThrow(/NOT_CONFIGURED/);
  });

  it("falls back to mockPriceProvider on GET /market-data/prices when stub throws, and fails closed (503) on executable POST /market-data/quotes", async () => {
    process.env.PRICE_PROVIDER = "metals_api";
    const app = createApp();
    const res = await request(app).get("/market-data/prices?currency=EUR");
    expect(res.status).toBe(200);
    expect(res.body.liveCustody).toBe(false);
    expect(res.body.kind).toBe("practice_indicative");
    expect(res.body.quoteCurrency).toBe("EUR");
    expect(res.body.prices.goldUsdPerGram).toBeTypeOf("number");
    expect(res.body.prices.btcUsd).toBeTypeOf("number");

    const quoteRes = await request(app)
      .post("/market-data/quotes")
      .send({ asset: "GOLD", side: "buy" });
    expect(quoteRes.status).toBe(503);

    // With a healthy provider, POST /market-data/quotes returns 201 with explicit currency
    delete process.env.PRICE_PROVIDER;
    const okQuoteRes = await request(app)
      .post("/market-data/quotes")
      .send({ asset: "GOLD", side: "buy", currency: "EUR" });
    expect(okQuoteRes.status).toBe(201);
    expect(okQuoteRes.body.quote.quoteId).toMatch(/^q_/);
    expect(okQuoteRes.body.quote.currency).toBe("EUR");
  });
});
