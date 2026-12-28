import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { createApp } from "../app.js";
import { db, getBalance } from "../data/mock-db.js";
import { getDbClient, resetDatabaseTables } from "../db/client.js";
import { adminAuditLogsTable, kycEventsTable } from "../db/schema.js";
import {
  createResilientPriceProvider,
  metalsApiProvider,
  type PriceProvider,
} from "../providers/price/index.js";
import { pspAdapter } from "../adapters/psp.adapter.js";
import { kycAdapter } from "../adapters/kyc.adapter.js";

function makeProvider(id: string, goldEur: number): PriceProvider {
  return {
    id,
    async getQuote(metal, quoteCurrency = "EUR") {
      return {
        metal,
        pricePerGram: metal === "gold" ? goldEur : 1.2,
        pricePerOunce: (metal === "gold" ? goldEur : 1.2) * 31.1034768,
        quoteCurrency,
        asOf: new Date().toISOString(),
        kind: "indicative_spot",
        reference: "LBMA",
        source: id,
        liveCustody: false,
      };
    },
    async getQuotes(quoteCurrency = "EUR") {
      return [
        await this.getQuote("gold", quoteCurrency),
        await this.getQuote("silver", quoteCurrency),
      ];
    },
  };
}

describe("Phase 2 — Commercial Price Failover, Live Stripe/Sumsub Adapters & Webhook Guards", () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabaseTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.METALS_API_KEY;
    delete process.env.METALPRICE_API_KEY;
    delete process.env.PSP_MODE;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.KYC_PROVIDER;
    delete process.env.SUMSUB_APP_TOKEN;
    delete process.env.SUMSUB_SECRET_KEY;
  });

  it("halts with PRICE_DEVIATION_HALT when primary vs secondary diverge by >1.5%, and fails over when primary errors", async () => {
    const diverging = createResilientPriceProvider(
      makeProvider("primary", 109.0),
      makeProvider("secondary", 105.0), // 3.67% divergence > 1.5%
      0.015,
    );
    await expect(diverging.getQuote("gold", "EUR")).rejects.toThrow(/PRICE_DEVIATION_HALT/);

    const aligned = createResilientPriceProvider(
      makeProvider("primary", 109.0),
      makeProvider("secondary", 109.5), // 0.46% divergence <= 1.5%
      0.015,
    );
    const q = await aligned.getQuote("gold", "EUR");
    expect(q.pricePerGram).toBe(109.0);
    expect(q.source).toBe("primary");

    const failingPrimary: PriceProvider = {
      id: "broken_primary",
      async getQuote() {
        throw new Error("timeout");
      },
      async getQuotes() {
        throw new Error("timeout");
      },
    };
    const failover = createResilientPriceProvider(
      failingPrimary,
      makeProvider("secondary_live", 109.25),
      0.015,
    );
    const fq = await failover.getQuote("gold", "EUR");
    expect(fq.pricePerGram).toBe(109.25);
    expect(fq.source).toBe("secondary_live");
  });

  it("parses live Metals-API rates when METALS_API_KEY is configured", async () => {
    process.env.METALS_API_KEY = "test_metals_key";
    // 1 EUR = 1 / 3390.28 oz XAU => ~109.00 EUR/g
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          timestamp: Math.floor(Date.now() / 1000),
          rates: { XAU: 1 / 3390.28, XAG: 1 / 37.32 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const quote = await metalsApiProvider.getQuote("gold", "EUR");
    expect(quote.source).toBe("metals-api.com");
    expect(quote.pricePerGram).toBeCloseTo(109.0, 2);
  });

  it("verifies Stripe webhook against exact raw body (even with whitespace) and handles charge.refunded + audit log", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "phase2_refund@aurix.gold",
      password: "Password123!",
      fullName: "Refund User",
    });
    const userId = reg.body.user.id;
    db.balances.set(`${userId}:FIAT`, { userId, asset: "FIAT", balance: 300 });

    // Intentionally pretty-printed JSON with spaces/newlines — would FAIL if verified against JSON.stringify(req.body)!
    const rawPrettyPayload = JSON.stringify(
      {
        id: "evt_refund_p2_001",
        type: "charge.refunded",
        data: {
          object: {
            id: "ch_p2_001",
            amount: 10000, // €100.00
            currency: "eur",
            metadata: { userId },
            status: "succeeded",
          },
        },
        created: Math.floor(Date.now() / 1000),
      },
      null,
      2,
    );
    const sig = pspAdapter.signPayload(rawPrettyPayload);

    const res = await request(app)
      .post("/payments/webhook")
      .set("stripe-signature", sig)
      .set("Content-Type", "application/json")
      .send(rawPrettyPayload);

    expect(res.status).toBe(200);
    expect(res.body.handled).toBe("charge.refunded");
    expect(res.body.reversed).toBe(true);
    expect(getBalance(userId, "FIAT").balance).toBe(200);

    const dbClient = await getDbClient();
    const audits = await dbClient
      .select()
      .from(adminAuditLogsTable)
      .where(eq(adminAuditLogsTable.targetId, userId));
    expect(audits.some((a: any) => a.action === "psp_charge_refunded")).toBe(true);
  });

  it("calls live Stripe API when PSP_MODE=live and fails closed when STRIPE_SECRET_KEY is missing", async () => {
    process.env.PSP_MODE = "live";
    await expect(
      pspAdapter.createDepositIntent({ userId: "u1", amountCents: 5000, currency: "EUR" }),
    ).rejects.toThrow(/STRIPE_NOT_CONFIGURED/);

    process.env.STRIPE_SECRET_KEY = "sk_test_mock";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "pi_live_123",
          client_secret: "pi_live_123_secret_abc",
          amount: 5000,
          currency: "eur",
          status: "requires_payment_method",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const intent = await pspAdapter.createDepositIntent({
      userId: "u1",
      amountCents: 5000,
      currency: "EUR",
    });
    expect(intent.intentId).toBe("pi_live_123");
    expect(intent.clientSecret).toBe("pi_live_123_secret_abc");
  });

  it("signs Sumsub SDK token requests when KYC_PROVIDER=sumsub and deduplicates KYC webhooks in PostgreSQL", async () => {
    process.env.KYC_PROVIDER = "sumsub";
    await expect(kycAdapter.generateSdkToken("u_sumsub_1")).rejects.toThrow(/SUMSUB_NOT_CONFIGURED/);

    process.env.SUMSUB_APP_TOKEN = "sbx:app_token";
    process.env.SUMSUB_SECRET_KEY = "sbx_secret_key";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ token: "_act-sbx-live-token", userId: "u_sumsub_1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const session = await kycAdapter.generateSdkToken("u_sumsub_1");
    expect(session.provider).toBe("sumsub");
    expect(session.token).toBe("_act-sbx-live-token");
    const callInit = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    const headers = callInit.headers as Record<string, string>;
    expect(headers["X-App-Token"]).toBe("sbx:app_token");
    expect(headers["X-App-Access-Sig"]).toMatch(/^[a-f0-9]{64}$/);

    // Persistent KYC webhook replay guard
    const reg = await request(app).post("/auth/register").send({
      email: "phase2_kyc@aurix.gold",
      password: "Password123!",
      fullName: "KYC Replay User",
    });
    const userId = reg.body.user.id;
    const rawKyc = JSON.stringify({
      applicantId: "app_p2_1",
      externalUserId: userId,
      reviewStatus: "completed",
      reviewResult: { reviewAnswer: "GREEN" },
      createdAt: new Date().toISOString(),
    });
    const sig = kycAdapter.signPayload(rawKyc);

    const first = await request(app)
      .post("/kyc/webhook")
      .set("x-payload-digest", sig)
      .set("Content-Type", "application/json")
      .send(rawKyc);
    expect(first.status).toBe(200);
    expect(first.body.status).toBe("verified");

    const replay = await request(app)
      .post("/kyc/webhook")
      .set("x-payload-digest", sig)
      .set("Content-Type", "application/json")
      .send(rawKyc);
    expect(replay.status).toBe(200);
    expect(replay.body.duplicate).toBe(true);

    const dbClient = await getDbClient();
    const kycRows = await dbClient
      .select()
      .from(kycEventsTable)
      .where(eq(kycEventsTable.externalUserId, userId));
    expect(kycRows).toHaveLength(1);
  });
});
