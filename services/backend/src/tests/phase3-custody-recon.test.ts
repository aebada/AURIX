import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { createApp } from "../app.js";
import { db } from "../data/mock-db.js";
import { signToken } from "../lib/jwt.js";
import { getDbClient, resetDatabaseTables } from "../db/client.js";
import { adminAuditLogsTable, metalOrdersTable } from "../db/schema.js";
import { createAccount, gramsToBpc } from "../db/ledger-service.js";
import * as custodyMod from "../providers/custody/index.js";

describe("Phase 3 — 3-Way Reconciliation, Auto-Halt Circuit Breaker & Buy-to-Allocate Saga", () => {
  const app = createApp();
  const adminId = "usr_p3_admin";
  let adminToken: string;

  beforeEach(async () => {
    await resetDatabaseTables();
    db.featureFlags.RESERVE_LIVE = false;
    db.featureFlags.MAINTENANCE_MODE = false;

    db.users.set(adminId, {
      id: adminId,
      email: "admin_p3@aurixapp.de",
      fullName: "Phase 3 Admin",
      passwordHash: "hash",
      role: "admin",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });
    adminToken = signToken({ sub: adminId, email: "admin_p3@aurixapp.de" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    db.featureFlags.RESERVE_LIVE = false;
    db.featureFlags.MAINTENANCE_MODE = false;
  });

  it("POST /reserve/reconcile passes cleanly when custody reserves >= PostgreSQL user liabilities", async () => {
    await createAccount({
      ownerUserId: "usr_p3_holder",
      accountType: "user_wallet",
      asset: "GOLD",
      initialBalanceAtomic: gramsToBpc(10.0),
    });

    vi.spyOn(custodyMod, "getCustodyProvider").mockReturnValue({
      id: "bullionvault_live_mock",
      async allocate() {
        throw new Error("unused");
      },
      async confirmAllocation() {
        throw new Error("unused");
      },
      async reportReserves() {
        return {
          asOf: new Date().toISOString(),
          goldGrams: 12.5,
          silverGrams: 0,
          practice: true,
          liveVault: false,
          note: "Attested",
        };
      },
      async redeem() {
        throw new Error("unused");
      },
    });

    const res = await request(app)
      .post("/reserve/reconcile")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ autoHaltOnDrift: true });

    expect(res.status).toBe(200);
    expect(res.body.report.healthy).toBe(true);
    expect(res.body.report.discrepancies).toHaveLength(0);
    expect(res.body.report.ledger.userGoldGrams).toBe(10);
    expect(res.body.report.custody.goldGrams).toBe(12.5);
    expect(db.featureFlags.MAINTENANCE_MODE).toBe(false);
  });

  it("auto-triggers MAINTENANCE_MODE and logs admin_audit_logs when custody gold deficit exceeds 0.0001g", async () => {
    await createAccount({
      ownerUserId: "usr_p3_deficit",
      accountType: "user_wallet",
      asset: "GOLD",
      initialBalanceAtomic: gramsToBpc(25.0),
    });

    vi.spyOn(custodyMod, "getCustodyProvider").mockReturnValue({
      id: "bullionvault_live_mock",
      async allocate() {
        throw new Error("unused");
      },
      async confirmAllocation() {
        throw new Error("unused");
      },
      async reportReserves() {
        return {
          asOf: new Date().toISOString(),
          goldGrams: 20.0, // 5.0g deficit!
          silverGrams: 0,
          practice: true,
          liveVault: false,
          note: "Deficit simulation",
        };
      },
      async redeem() {
        throw new Error("unused");
      },
    });

    const res = await request(app)
      .post("/reserve/reconcile")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ autoHaltOnDrift: true });

    expect(res.status).toBe(409);
    expect(res.body.report.healthy).toBe(false);
    expect(res.body.report.maintenanceModeTriggered).toBe(true);
    expect(res.body.report.discrepancies[0].code).toBe("CUSTODY_GOLD_DEFICIT");
    expect(db.featureFlags.MAINTENANCE_MODE).toBe(true);

    const dbClient = await getDbClient();
    const audits = await dbClient
      .select()
      .from(adminAuditLogsTable)
      .where(eq(adminAuditLogsTable.action, "reconciliation_drift_halt"));
    expect(audits).toHaveLength(1);
  });

  it("compensates metal order to failed in PostgreSQL and logs audit alert if custodian allocation fails", async () => {
    const createRes = await request(app)
      .post("/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ metal: "gold", fiatAmount: 200, fiatCurrency: "EUR" });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id;

    const payRes = await request(app)
      .post(`/orders/${orderId}/pay`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(payRes.status).toBe(200);

    vi.spyOn(custodyMod, "getCustodyProvider").mockReturnValue({
      id: "bullionvault_live_mock",
      async allocate() {
        throw new Error("custodian_vault_timeout");
      },
      async confirmAllocation() {
        throw new Error("unused");
      },
      async reportReserves() {
        throw new Error("unused");
      },
      async redeem() {
        throw new Error("unused");
      },
    });

    const allocRes = await request(app)
      .post(`/orders/${orderId}/allocate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(allocRes.status).toBe(502);
    expect(allocRes.body.error).toMatch(/custodian_vault_timeout/);

    const dbClient = await getDbClient();
    const rows = await dbClient
      .select()
      .from(metalOrdersTable)
      .where(eq(metalOrdersTable.id, orderId));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("failed");

    const audits = await dbClient
      .select()
      .from(adminAuditLogsTable)
      .where(eq(adminAuditLogsTable.targetId, orderId));
    expect(audits.some((a: any) => a.action === "allocation_saga_failed")).toBe(true);
  });

  it("refuses allocation with 503 if RESERVE_LIVE=true while CustodyProvider is mock", async () => {
    const createRes = await request(app)
      .post("/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ metal: "gold", fiatAmount: 100, fiatCurrency: "EUR" });
    const orderId = createRes.body.order.id;
    await request(app)
      .post(`/orders/${orderId}/pay`)
      .set("Authorization", `Bearer ${adminToken}`);

    db.featureFlags.RESERVE_LIVE = true;

    const allocRes = await request(app)
      .post(`/orders/${orderId}/allocate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(allocRes.status).toBe(503);
    expect(allocRes.body.error).toMatch(/LIVE_CUSTODY_REQUIRED/);
  });
});
