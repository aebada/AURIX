import { describe, it, expect, vi, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";
import * as priceProviderMod from "../../../providers/price/index.js";

describe("Server-authoritative pricing (RISK-01)", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.PRICE_PROVIDER;
  });

  it("ignores malicious client-supplied pricePerUnit=0.01 on POST /payments/buy", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "attacker@example.com",
      password: "Password123!",
      fullName: "Attacker",
    });
    const token = reg.body.token;
    db.users.get(reg.body.user.id)!.kycStatus = "verified";

    // Fund $100 fiat via topup
    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 100, pricePerUnit: 0.01 });

    expect(buyRes.status).toBe(201);
    // At spot ~$87.42/g, $100 buys ~1.138g, NEVER 9,950g
    expect(buyRes.body.transaction.amount).toBeLessThan(2.0);
    expect(buyRes.body.transaction.amount).toBeGreaterThan(0.5);
  });

  it("locks in spot rate using 30s quote from POST /market-data/quotes", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "trader@example.com",
      password: "Password123!",
      fullName: "Gold Trader",
    });
    const token = reg.body.token;
    db.users.get(reg.body.user.id)!.kycStatus = "verified";

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 200 });

    const quoteRes = await request(app).post("/market-data/quotes").send({
      asset: "GOLD",
      side: "buy",
    });
    expect(quoteRes.status).toBe(201);
    expect(quoteRes.body.quote.quoteId).toMatch(/^q_/);
    const quoteId = quoteRes.body.quote.quoteId;

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 100, quoteId });

    expect(buyRes.status).toBe(201);
    expect(buyRes.body.transaction.amount).toBeGreaterThan(1.0);

    // Replay attempt with consumed quoteId should fail
    const replayRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 50, quoteId });

    expect(replayRes.status).toBe(400);
    expect(replayRes.body.error).toMatch(/Price quote not found or expired/i);
  });

  it("blocks direct fiat top-up in production unless ALLOW_DEV_TOPUP=true", async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "production-super-secret-key-32-chars-min";
    delete process.env.ALLOW_DEV_TOPUP;

    const reg = await request(app).post("/auth/register").send({
      email: "produser@example.com",
      password: "Password123!",
      fullName: "Prod User",
    });
    const token = reg.body.token;

    const topupRes = await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    expect(topupRes.status).toBe(403);
    expect(topupRes.body.error).toMatch(/Direct fiat topup is disabled in production/i);

    process.env.NODE_ENV = prevEnv;
    if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
    else delete process.env.JWT_SECRET;
  });

  it("executes POST /payments/buy at live PriceProvider EUR/g instead of hardcoded 80 or 87.42", async () => {
    vi.spyOn(priceProviderMod, "getPriceProvider").mockReturnValue({
      id: "gold-api.com",
      async getQuote(metal, quoteCurrency = "EUR") {
        return {
          metal,
          pricePerGram: metal === "gold" ? 109.0 : 1.25,
          pricePerOunce: metal === "gold" ? 3390.28 : 38.88,
          quoteCurrency,
          asOf: new Date().toISOString(),
          kind: "indicative_spot",
          reference: "LBMA",
          source: "gold-api.com+open.er-api.com",
          liveCustody: false,
        };
      },
      async getQuotes(quoteCurrency = "EUR") {
        return [
          await this.getQuote("gold", quoteCurrency),
          await this.getQuote("silver", quoteCurrency),
        ];
      },
    });

    const reg = await request(app).post("/auth/register").send({
      email: "livebuyer@example.com",
      password: "Password123!",
      fullName: "Live Buyer",
    });
    const token = reg.body.token;
    db.users.get(reg.body.user.id)!.kycStatus = "verified";

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 100 });

    expect(buyRes.status).toBe(201);
    // Fee = 0.50 EUR, net = 99.50 EUR, grams = 99.50 / 109.0 = 0.9128g (NOT 1.138g or 1.2438g)
    expect(buyRes.body.transaction.fee).toBe(0.5);
    expect(buyRes.body.transaction.amount).toBeCloseTo(0.9128, 4);
  });

  it("fails closed with 503 when live PriceProvider is unavailable (never falls back to 80/87.42)", async () => {
    process.env.PRICE_PROVIDER = "live";
    vi.spyOn(priceProviderMod, "getPriceProvider").mockReturnValue({
      id: "gold-api.com",
      async getQuote() {
        throw new Error("upstream_timeout");
      },
      async getQuotes() {
        throw new Error("upstream_timeout");
      },
    });

    const reg = await request(app).post("/auth/register").send({
      email: "outagebuyer@example.com",
      password: "Password123!",
      fullName: "Outage Buyer",
    });
    const token = reg.body.token;
    db.users.get(reg.body.user.id)!.kycStatus = "verified";

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 100 });
    expect(buyRes.status).toBe(503);

    const orderRes = await request(app)
      .post("/orders")
      .set("Authorization", `Bearer ${token}`)
      .send({ metal: "gold", fiatAmount: 100, fiatCurrency: "EUR" });
    expect(orderRes.status).toBe(503);
  });

  it("rejects stale quotes (>60s old) with 503", async () => {
    process.env.PRICE_PROVIDER = "live";
    const staleDate = new Date(Date.now() - 120_000).toISOString();
    vi.spyOn(priceProviderMod, "getPriceProvider").mockReturnValue({
      id: "gold-api.com",
      async getQuote(metal, quoteCurrency = "EUR") {
        return {
          metal,
          pricePerGram: 109.0,
          pricePerOunce: 3390.28,
          quoteCurrency,
          asOf: staleDate,
          kind: "indicative_spot",
          reference: "LBMA",
          source: "gold-api.com+open.er-api.com",
          liveCustody: false,
        };
      },
      async getQuotes(quoteCurrency = "EUR") {
        return [
          await this.getQuote("gold", quoteCurrency),
          await this.getQuote("silver", quoteCurrency),
        ];
      },
    });

    const quoteRes = await request(app)
      .post("/market-data/quotes")
      .send({ asset: "GOLD", side: "buy", currency: "EUR" });
    expect(quoteRes.status).toBe(503);
  });
});
