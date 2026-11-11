import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import { kycAdapter } from "../../../adapters/kyc.adapter.js";

describe("KYC Provider Adapter & Webhook (F-301, RISK-07)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_kyc_test_01";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "kyc_user@aurix.gold",
      fullName: "KYC Test User",
      passwordHash: "hash_test_123",
      role: "user",
      kycStatus: "unverified",
      createdAt: new Date().toISOString(),
    });

    token = signToken({
      sub: userId,
      email: "kyc_user@aurix.gold",
    });
  });

  it("POST /kyc/sdk-token returns SDK session for client verification", async () => {
    const res = await request(app)
      .post("/kyc/sdk-token")
      .set("Authorization", `Bearer ${token}`)
      .send();

    expect(res.status).toBe(200);
    expect(res.body.session).toBeDefined();
    expect(res.body.session.token).toMatch(/^kyc_tok_/);
    expect(res.body.session.applicantId).toContain(userId);
  });

  it("POST /kyc/webhook rejects unsigned or tampered requests", async () => {
    const payload = JSON.stringify({
      applicantId: `app_${userId}`,
      externalUserId: userId,
      reviewStatus: "completed",
      reviewResult: { reviewAnswer: "GREEN" },
      createdAt: new Date().toISOString(),
    });

    const res = await request(app)
      .post("/kyc/webhook")
      .set("Content-Type", "application/json")
      .set("x-kyc-signature", "invalid_tampered_signature")
      .send(payload);

    expect(res.status).toBe(401);
    expect(res.body.error).toContain("HMAC signature");
  });

  it("POST /kyc/webhook updates user kycStatus to verified when signed with valid HMAC", async () => {
    const payloadObj = {
      applicantId: `app_${userId}`,
      externalUserId: userId,
      reviewStatus: "completed",
      reviewResult: { reviewAnswer: "GREEN" },
      createdAt: new Date().toISOString(),
    };
    const rawBody = JSON.stringify(payloadObj);
    const signature = kycAdapter.signPayload(rawBody);

    const res = await request(app)
      .post("/kyc/webhook")
      .set("Content-Type", "application/json")
      .set("x-kyc-signature", signature)
      .send(rawBody);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.status).toBe("verified");

    // Verify user is updated in database
    const user = db.users.get(userId);
    expect(user?.kycStatus).toBe("verified");
  });
});
