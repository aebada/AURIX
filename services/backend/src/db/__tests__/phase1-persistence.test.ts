import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.js";
import { db, getBalance } from "../../data/mock-db.js";
import { getDbClient, resetDatabaseTables } from "../client.js";
import {
  ledgerEntries,
  metalOrdersTable,
  priceQuotesTable,
  pspEventsTable,
} from "../schema.js";
import { pspAdapter } from "../../adapters/psp.adapter.js";
import * as priceProviderMod from "../../providers/price/index.js";

describe("Phase 1 — PostgreSQL ACID Double-Entry Ledger, Persistence & Idempotency", () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabaseTables();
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

  it("writes balanced double-entry journals for FIAT + GOLD on POST /payments/buy and enforces Idempotency-Key", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "phase1_buyer@aurix.gold",
      password: "Password123!",
      fullName: "Phase 1 Buyer",
    });
    const token = reg.body.token;
    const userId = reg.body.user.id;
    db.users.get(userId)!.kycStatus = "verified";

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 500 });

    const buy1 = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .set("Idempotency-Key", "idem_buy_p1_001")
      .send({ asset: "GOLD", fiatAmount: 100, currency: "EUR" });

    expect(buy1.status).toBe(201);
    expect(buy1.body.journals.fiat).toMatch(/^jnl_/);
    expect(buy1.body.journals.metal).toMatch(/^jnl_/);

    // Verify PostgreSQL double-entry invariant on both journals
    const dbClient = await getDbClient();
    for (const jnlId of [buy1.body.journals.fiat, buy1.body.journals.metal]) {
      const entries = await dbClient
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.journalId, jnlId));
      expect(entries.length).toBeGreaterThanOrEqual(2);
      const debits = entries
        .filter((e: any) => e.direction === "DEBIT")
        .reduce((s: bigint, e: any) => s + BigInt(e.amountAtomic), 0n);
      const credits = entries
        .filter((e: any) => e.direction === "CREDIT")
        .reduce((s: bigint, e: any) => s + BigInt(e.amountAtomic), 0n);
      expect(debits).toBe(credits);
    }

    // Replaying with the same Idempotency-Key returns 200 without double-debiting
    const buyReplay = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .set("Idempotency-Key", "idem_buy_p1_001")
      .send({ asset: "GOLD", fiatAmount: 100, currency: "EUR" });

    expect(buyReplay.status).toBe(200);
    expect(buyReplay.body.idempotentReplay).toBe(true);
    expect(getBalance(userId, "FIAT").balance).toBe(400);
    expect(getBalance(userId, "GOLD").balance).toBeCloseTo(0.995, 4);
  });

  it("deduplicates replayed Stripe webhooks via PostgreSQL psp_events table", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "phase1_webhook@aurix.gold",
      password: "Password123!",
      fullName: "Webhook User",
    });
    const userId = reg.body.user.id;

    const eventPayload = JSON.stringify({
      id: "evt_phase1_unique_001",
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: "pi_phase1_001",
          amount: 25000, // €250.00
          currency: "eur",
          metadata: { userId },
          status: "succeeded",
        },
      },
      created: Math.floor(Date.now() / 1000),
    });
    const sig = pspAdapter.signPayload(eventPayload);

    const first = await request(app)
      .post("/payments/webhook")
      .set("stripe-signature", sig)
      .set("Content-Type", "application/json")
      .send(eventPayload);
    expect(first.status).toBe(200);
    expect(first.body.credited).toBe(250);

    // Replay same webhook event
    const second = await request(app)
      .post("/payments/webhook")
      .set("stripe-signature", sig)
      .set("Content-Type", "application/json")
      .send(eventPayload);
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);

    // Credited only once
    expect(getBalance(userId, "FIAT").balance).toBe(250);

    const dbClient = await getDbClient();
    const rows = await dbClient
      .select()
      .from(pspEventsTable)
      .where(eq(pspEventsTable.eventId, "evt_phase1_unique_001"));
    expect(rows).toHaveLength(1);
  });

  it("persists metal orders and price quotes to PostgreSQL tables", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "phase1_orders@aurix.gold",
      password: "Password123!",
      fullName: "Order User",
    });
    const token = reg.body.token;
    const userId = reg.body.user.id;
    db.users.get(userId)!.kycStatus = "verified";

    // Quote persisted in price_quotes
    const qRes = await request(app)
      .post("/market-data/quotes")
      .send({ asset: "GOLD", side: "buy", currency: "EUR" });
    expect(qRes.status).toBe(201);

    const dbClient = await getDbClient();
    const qRows = await dbClient
      .select()
      .from(priceQuotesTable)
      .where(eq(priceQuotesTable.quoteId, qRes.body.quote.quoteId));
    expect(qRows).toHaveLength(1);
    expect(qRows[0].consumedAt).toBeNull();

    // Order persisted in metal_orders and status updated across pay -> allocate
    const oRes = await request(app)
      .post("/orders")
      .set("Authorization", `Bearer ${token}`)
      .send({ metal: "gold", fiatAmount: 200, fiatCurrency: "EUR" });
    expect(oRes.status).toBe(201);
    const orderId = oRes.body.order.id;

    await request(app)
      .post(`/orders/${orderId}/pay`)
      .set("Authorization", `Bearer ${token}`);
    await request(app)
      .post(`/orders/${orderId}/allocate`)
      .set("Authorization", `Bearer ${token}`);

    const orderRows = await dbClient
      .select()
      .from(metalOrdersTable)
      .where(eq(metalOrdersTable.id, orderId));
    expect(orderRows).toHaveLength(1);
    expect(orderRows[0].status).toBe("allocated");
    expect(orderRows[0].custodyAllocationId).toBeTruthy();
  });
});
