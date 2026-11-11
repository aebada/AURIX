import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { signToken } from "../../../lib/jwt.js";
import { db } from "../../../data/mock-db.js";

describe("London Connectors — Task 3 & 5 Practice Metal Order Machine & Mint Gate", () => {
  const app = createApp();
  const userToken = signToken({ sub: "usr_demo", email: "demo@aurix.gold" });
  const otherToken = signToken({ sub: "usr_other", email: "other@aurix.gold" });
  const adminToken = signToken({ sub: "usr_admin", email: "admin@aurix.gold" });

  beforeAll(() => {
    db.users.set("usr_demo", {
      id: "usr_demo",
      email: "demo@aurix.gold",
      passwordHash: "hash",
      fullName: "Demo User",
      createdAt: new Date().toISOString(),
      kycStatus: "verified",
      role: "user",
    });
    db.users.set("usr_other", {
      id: "usr_other",
      email: "other@aurix.gold",
      passwordHash: "hash",
      fullName: "Other User",
      createdAt: new Date().toISOString(),
      kycStatus: "verified",
      role: "user",
    });
    db.users.set("usr_admin", {
      id: "usr_admin",
      email: "admin@aurix.gold",
      passwordHash: "hash",
      fullName: "Admin User",
      createdAt: new Date().toISOString(),
      kycStatus: "verified",
      role: "admin",
    });
  });

  it("runs quoted -> paid -> allocated and refuses mint with 403", async () => {
    const createRes = await request(app)
      .post("/orders")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ metal: "gold", fiatAmount: 25, fiatCurrency: "EUR" });
    expect(createRes.status).toBe(201);
    expect(createRes.body.liveMint).toBe(false);
    expect(createRes.body.reserveLive).toBe(false);
    expect(createRes.body.order.status).toBe("quoted");
    expect(createRes.body.order.grams).toBeGreaterThan(0);
    expect(createRes.body.quote.liveCustody).toBe(false);

    const orderId = createRes.body.order.id;

    // Cannot allocate before pay (Review Focus #2)
    const earlyAlloc = await request(app)
      .post(`/orders/${orderId}/allocate`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(earlyAlloc.status).toBe(409);

    // Other user cannot pay (Review Focus #1 - IDOR)
    const idorPay = await request(app)
      .post(`/orders/${orderId}/pay`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(idorPay.status).toBe(403);

    // Pay
    const payRes = await request(app)
      .post(`/orders/${orderId}/pay`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(payRes.status).toBe(200);
    expect(payRes.body.order.status).toBe("paid");

    // Allocate
    const allocRes = await request(app)
      .post(`/orders/${orderId}/allocate`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(allocRes.status).toBe(200);
    expect(allocRes.body.order.status).toBe("allocated");
    expect(allocRes.body.order.custodyAllocationId).toBeTruthy();
    expect(allocRes.body.allocation.practice).toBe(true);
    expect(allocRes.body.allocation.liveVault).toBe(false);

    // Cannot cancel after allocated (Review Focus #2)
    const lateCancel = await request(app)
      .post(`/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(lateCancel.status).toBe(409);

    // Mint MUST return 403
    const mintRes = await request(app)
      .post(`/orders/${orderId}/mint`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(mintRes.status).toBe(403);
    expect(mintRes.body.error).toMatch(/gated|RESERVE_LIVE|mint/i);

    // Admin list & reserves
    const adminList = await request(app)
      .get("/admin/metal-orders")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.orders.some((o: { id: string }) => o.id === orderId)).toBe(true);

    const adminReserves = await request(app)
      .get("/admin/metal-orders/reserves")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminReserves.status).toBe(200);
    expect(adminReserves.body.liveVault).toBe(false);
    expect(adminReserves.body.reserveLive).toBe(false);
  });
});
