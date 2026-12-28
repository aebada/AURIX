import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db, getBalance } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import { brokerAdapter } from "../../../adapters/broker.adapter.js";
import * as priceProviderMod from "../../../providers/price/index.js";

describe("Broker & Voucher Gift Card Adapters (F-402)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_voucher_tester";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "shopper@aurix.gold",
      fullName: "Gold Shopper",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.set(`${userId}:GOLD`, {
      userId,
      asset: "GOLD",
      balance: 10.0,
      balanceAtomic: "100000",
    });

    db.balances.set(`${userId}:FIAT`, {
      userId,
      asset: "FIAT",
      balance: 500,
      balanceAtomic: "50000",
    });

    token = signToken({
      sub: userId,
      email: "shopper@aurix.gold",
    });

    vi.spyOn(priceProviderMod, "getPriceProvider").mockReturnValue({
      id: "gold-api.com",
      async getQuote(metal, quoteCurrency = "EUR") {
        return {
          metal,
          pricePerGram: metal === "gold" ? 100.0 : 1.2,
          pricePerOunce: metal === "gold" ? 3110.35 : 37.32,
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("brokerAdapter executes fractional equity basket orders via Alpaca/DriveWealth", async () => {
    const order = await brokerAdapter.executeEquityOrder({
      userId,
      ticker: "GLD",
      side: "BUY",
      shares: 2.5,
      orderType: "MARKET",
    });

    expect(order.status).toBe("FILLED");
    expect(order.brokerOrderId).toMatch(/^ord_/);
    expect(order.executedPriceUsd).toBeGreaterThan(0);
  });

  it("GET /vouchers/catalog lists supported merchant brands", async () => {
    const res = await request(app).get("/vouchers/catalog");

    expect(res.status).toBe(200);
    expect(res.body.catalog.length).toBeGreaterThanOrEqual(3);
    expect(res.body.catalog[0].brand).toContain("Amazon");
  });

  it("POST /vouchers/purchase purchases merchant gift card directly with vaulted gold", async () => {
    // Buy 40 EUR Amazon card with gold (0.4g @ 100 EUR/g live spot)
    const res = await request(app)
      .post("/vouchers/purchase")
      .set("Authorization", `Bearer ${token}`)
      .send({
        cardId: "gc_amazon_de",
        amountFiat: 40,
        paymentAsset: "GOLD",
      });

    expect(res.status).toBe(201);
    expect(res.body.order).toBeDefined();
    expect(res.body.order.claimCode).toMatch(/^AX-GIFT-/);
    expect(res.body.order.paidGrams).toBe(0.4);

    const goldBal = getBalance(userId, "GOLD");
    expect(goldBal.balance).toBe(9.6);
  });
});
