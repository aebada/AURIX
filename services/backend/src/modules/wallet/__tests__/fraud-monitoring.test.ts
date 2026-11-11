import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";

describe("Real-time AI fraud interception & Admin Monitoring (F-202)", () => {
  const app = createApp();

  it("flags high-risk transfers as pending and surfaces them in GET /admin/monitoring", async () => {
    // 1. Create and verify sender
    const senderRes = await request(app).post("/auth/register").send({
      email: "sender_whale@example.com",
      password: "Password123!",
      fullName: "Whale Sender",
    });
    const senderToken = senderRes.body.token;
    const senderId = senderRes.body.user.id;
    db.users.get(senderId)!.kycStatus = "verified";

    // 2. Create recipient
    const recipientRes = await request(app).post("/auth/register").send({
      email: "recipient_target@example.com",
      password: "Password123!",
      fullName: "Target Recipient",
    });
    const recipientId = recipientRes.body.user.id;

    // Top up sender with $10,000 and buy 10g Gold
    await request(app)
      .post("/payments/topup")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({ amount: 10000 });

    await request(app)
      .post("/payments/buy")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({ asset: "GOLD", fiatAmount: 1000 });

    // Seed 11 recent transactions for sender so velocity > 10
    for (let i = 0; i < 11; i++) {
      db.transactions.push({
        id: `seed_tx_${i}`,
        type: "buy",
        toUserId: senderId,
        asset: "GOLD",
        amount: 0.1,
        fee: 0,
        status: "settled",
        createdAt: new Date().toISOString(),
      });
    }

    // Attempt high-risk transfer: 6.0g Gold (>50,000 BPC atomic threshold) to brand new recipient with velocity > 10
    const transferRes = await request(app)
      .post("/wallet/transfer")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        toEmail: "recipient_target@example.com",
        asset: "GOLD",
        amount: 6.0,
      });

    expect(transferRes.status).toBe(201);
    const txn = transferRes.body.transaction;
    expect(txn.status).toBe("pending");
    expect(txn.riskLevel).toBe("high");
    expect(txn.riskScore).toBeGreaterThanOrEqual(0.7);

    // Recipient must NOT have been credited yet
    const targetGold = db.balances.get(`${recipientId}:GOLD`);
    expect(targetGold?.balance ?? 0).toBe(0);

    // Admin login
    const adminRes = await request(app).post("/auth/login").send({
      email: "admin@aurix.com",
      password: "AurixAdmin!2026",
    });
    const adminToken = adminRes.body.token;

    // Check GET /admin/monitoring
    const monRes = await request(app)
      .get("/admin/monitoring")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(monRes.status).toBe(200);
    expect(monRes.body.flaggedTransactions.some((t: any) => t.id === txn.id)).toBe(true);
    expect(monRes.body.summary.flaggedCount).toBeGreaterThanOrEqual(1);

    // Approve the pending transaction
    const decisionRes = await request(app)
      .post(`/admin/transactions/${txn.id}/decision`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "approve" });

    expect(decisionRes.status).toBe(200);
    expect(decisionRes.body.transaction.status).toBe("settled");

    // Recipient should now be credited
    const creditedGold = db.balances.get(`${recipientId}:GOLD`);
    expect(creditedGold?.balance).toBe(6.0);
  });
});
