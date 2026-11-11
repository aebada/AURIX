import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db, getBalance, adjustBalance } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import { pspAdapter } from "../../../adapters/psp.adapter.js";

describe("PSP Payment Adapter & Webhooks (F-302, RISK-04)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_psp_test_01";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "psp_user@aurix.gold",
      fullName: "PSP User",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.set(`${userId}:FIAT`, {
      userId,
      asset: "FIAT",
      balance: 100,
      balanceAtomic: "10000",
    });

    token = signToken({
      sub: userId,
      email: "psp_user@aurix.gold",
    });
  });

  it("POST /payments/deposit-intent generates clientSecret for frontend Stripe/Tap SDK", async () => {
    const res = await request(app)
      .post("/payments/deposit-intent")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amountCents: 5000,
        currency: "EUR",
        provider: "stripe",
      });

    expect(res.status).toBe(201);
    expect(res.body.intent).toBeDefined();
    expect(res.body.intent.intentId).toMatch(/^pi_/);
    expect(res.body.intent.clientSecret).toContain(res.body.intent.intentId);
    expect(res.body.intent.amountCents).toBe(5000);
  });

  it("POST /payments/webhook rejects unauthorized or unsigned PSP callbacks with 401", async () => {
    const payload = JSON.stringify({
      id: "evt_123",
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: "pi_123",
          amount: 5000,
          currency: "eur",
          metadata: { aurixUserId: userId },
          status: "succeeded",
        },
      },
      created: Date.now(),
    });

    const res = await request(app)
      .post("/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", "tampered_sig")
      .send(payload);

    expect(res.status).toBe(401);
    expect(res.body.error).toContain("Invalid PSP webhook signature");
  });

  it("POST /payments/webhook credits fiat balance when receiving signed webhook event", async () => {
    const payloadObj = {
      id: "evt_legit_01",
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: "pi_legit_01",
          amount: 5000, // 50.00 EUR
          currency: "eur",
          metadata: { aurixUserId: userId },
          status: "succeeded",
        },
      },
      created: Date.now(),
    };
    const rawBody = JSON.stringify(payloadObj);
    const signature = pspAdapter.signPayload(rawBody);

    const res = await request(app)
      .post("/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signature)
      .send(rawBody);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.credited).toBe(50);

    const newBalance = getBalance(userId, "FIAT");
    expect(newBalance.balance).toBe(150);
  });

  it("POST /payments/payout dispatches IBAN withdrawal for verified customer and debits balance", async () => {
    const res = await request(app)
      .post("/payments/payout")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amountCents: 4000, // 40.00 EUR
        currency: "EUR",
        destinationIban: "DE89370400440532013000",
      });

    expect(res.status).toBe(201);
    expect(res.body.payout).toBeDefined();
    expect(res.body.payout.status).toBe("pending");
    expect(res.body.payout.payoutId).toMatch(/^po_/);

    const afterBalance = getBalance(userId, "FIAT");
    expect(afterBalance.balance).toBe(60);
  });
});
