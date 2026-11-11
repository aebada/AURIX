import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import { porService } from "../por-service.js";

describe("Proof-of-Reserve Merkle Engine & Vault Allocation (F-303)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_por_test_01";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "por_user@aurix.gold",
      fullName: "PoR Tester",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.set(`${userId}:GOLD`, {
      userId,
      asset: "GOLD",
      balance: 15.5,
      balanceAtomic: "155000",
    });

    db.balances.set(`${userId}:SILVER`, {
      userId,
      asset: "SILVER",
      balance: 120.0,
      balanceAtomic: "1200000",
    });

    token = signToken({
      sub: userId,
      email: "por_user@aurix.gold",
    });
  });

  it("GET /reserve/por generates continuous solvency report with valid Merkle root", async () => {
    const res = await request(app).get("/reserve/por");

    expect(res.status).toBe(200);
    expect(res.body.report).toBeDefined();
    expect(res.body.report.rootHash).toHaveLength(64); // SHA-256 hex
    expect(res.body.report.isSolvent).toBe(true);
    expect(res.body.report.reserves.goldGrams).toBeGreaterThan(2000);
    expect(res.body.report.coverageRatio.gold).toBeGreaterThan(1.0);
  });

  it("GET /reserve/bars returns physical bullion list with Zurich and London custodians", async () => {
    const res = await request(app).get("/reserve/bars");

    expect(res.status).toBe(200);
    expect(res.body.reserves.bars.length).toBeGreaterThanOrEqual(4);
    expect(res.body.reserves.bars[0].serialNumber).toBe("CH-ZRH-9999-001");
  });

  it("GET /reserve/bars/:serial verifies single bar serial or returns 404", async () => {
    const valid = await request(app).get("/reserve/bars/CH-ZRH-9999-001");
    expect(valid.status).toBe(200);
    expect(valid.body.bar.custodian).toBe("Loomis International");

    const invalid = await request(app).get("/reserve/bars/NON_EXISTENT_BAR");
    expect(invalid.status).toBe(404);
  });

  it("GET /reserve/verify-balance allows authenticated user to cryptographically verify their balance leaf", async () => {
    const res = await request(app)
      .get("/reserve/verify-balance")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.proof.included).toBe(true);
    expect(res.body.proof.userId).toBe(userId);
    expect(res.body.proof.leafHash).toHaveLength(64);
    expect(res.body.proof.rootHash).toHaveLength(64);
  });
});
