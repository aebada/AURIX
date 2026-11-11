import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";

describe("Statements Export & Partner API Key Management (F-404)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_b2b_dev";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "partner@developer.com",
      fullName: "B2B Partner Dev",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.transactions.push({
      id: "txn_export_01",
      type: "buy",
      toUserId: userId,
      asset: "GOLD",
      amount: 10,
      fee: 2.5,
      status: "settled",
      partnerReference: "ref_test",
      createdAt: new Date().toISOString(),
    });

    token = signToken({
      sub: userId,
      email: "partner@developer.com",
    });
  });

  it("GET /statements/export returns JSON report and CSV export", async () => {
    // JSON
    const jsonRes = await request(app)
      .get("/statements/export")
      .set("Authorization", `Bearer ${token}`);

    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.transactions.length).toBeGreaterThanOrEqual(1);

    // CSV
    const csvRes = await request(app)
      .get("/statements/export?format=csv")
      .set("Authorization", `Bearer ${token}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.text).toContain("txn_export_01");
  });

  it("POST /partner-keys/create generates scoped live API key with hash security", async () => {
    const createRes = await request(app)
      .post("/partner-keys/create")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "E-Commerce Checkout Plugin",
        scopes: ["read:quotes", "write:transfers"],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.apiKey).toBeDefined();
    expect(createRes.body.secretKey).toMatch(/^ax_live_/);
    const keyId = createRes.body.apiKey.id;

    // List keys
    const listRes = await request(app)
      .get("/partner-keys/list")
      .set("Authorization", `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.keys.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.keys[0].id).toBe(keyId);
  });
});
