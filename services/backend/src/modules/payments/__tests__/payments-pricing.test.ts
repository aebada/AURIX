import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";

describe("Server-authoritative pricing (RISK-01)", () => {
  const app = createApp();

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
});
