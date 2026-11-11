import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";

describe("KYC gating on financial routes (RISK-07)", () => {
  const app = createApp();
  const origEnforceKyc = process.env.ENFORCE_KYC;
  const origAutoApprove = process.env.KYC_AUTO_APPROVE;

  beforeEach(() => {
    delete process.env.ENFORCE_KYC;
    delete process.env.KYC_AUTO_APPROVE;
  });

  afterEach(() => {
    if (origEnforceKyc !== undefined) process.env.ENFORCE_KYC = origEnforceKyc;
    else delete process.env.ENFORCE_KYC;
    if (origAutoApprove !== undefined) process.env.KYC_AUTO_APPROVE = origAutoApprove;
    else delete process.env.KYC_AUTO_APPROVE;
  });

  it("blocks unverified user from buying gold or transferring funds with 403", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "unverified@example.com",
      password: "Password123!",
      fullName: "Unverified User",
    });
    const token = reg.body.token;

    // Funding fiat should succeed (or unblocked in dev)
    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 50 });

    expect(buyRes.status).toBe(403);
    expect(buyRes.body.error).toMatch(/KYC verification required/i);
    expect(buyRes.body.kycStatus).toBe("unverified");

    const transferRes = await request(app)
      .post("/wallet/transfer")
      .set("Authorization", `Bearer ${token}`)
      .send({ toEmail: "admin@aurix.gold", asset: "FIAT", amount: 10 });

    expect(transferRes.status).toBe(403);
    expect(transferRes.body.error).toMatch(/KYC verification required/i);

    const etfRes = await request(app)
      .post("/etfs/GLD/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ fiatAmount: 25 });

    expect(etfRes.status).toBe(403);
    expect(etfRes.body.error).toMatch(/KYC verification required/i);
  });

  it("allows verified user to transact on /payments/buy and /wallet/transfer", async () => {
    const reg = await request(app).post("/auth/register").send({
      email: "verified-user@example.com",
      password: "Password123!",
      fullName: "Verified User",
    });
    const token = reg.body.token;
    const userId = reg.body.user.id;

    // Mark user verified
    const user = db.users.get(userId);
    if (user) {
      user.kycStatus = "verified";
      db.users.set(userId, user);
    }

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 50 });

    expect(buyRes.status).toBe(201);
    expect(buyRes.body.transaction).toBeDefined();
  });

  it("respects ENFORCE_KYC=false override", async () => {
    process.env.ENFORCE_KYC = "false";

    const reg = await request(app).post("/auth/register").send({
      email: "bypassed@example.com",
      password: "Password123!",
      fullName: "Bypassed User",
    });
    const token = reg.body.token;

    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 100 });

    const buyRes = await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${token}`)
      .send({ asset: "GOLD", fiatAmount: 50 });

    expect(buyRes.status).toBe(201);
  });
});
