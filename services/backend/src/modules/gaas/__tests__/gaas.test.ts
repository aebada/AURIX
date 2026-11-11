import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";

describe("Gold-as-a-Service Cross-Border Remittance & Partner Redemption API (RISK-06, F-204)", () => {
  const app = createApp();

  it("lists partner locations filterable by country", async () => {
    const res = await request(app).get("/gaas/locations?country=EG");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.locations)).toBe(true);
    expect(res.body.locations.length).toBeGreaterThan(0);
    expect(res.body.locations[0].country).toBe("EG");
  });

  it("submits partner application from /partner-with-us", async () => {
    const res = await request(app).post("/gaas/applications").send({
      businessName: "Nile Bullion Exchange",
      registrationNumber: "CR-987654",
      country: "EG",
      city: "Cairo",
      businessType: "exchange",
      contactName: "Tarek Mansour",
      contactEmail: "tarek@nilebullion.com",
      contactPhone: "+20 10 9876 5432",
    });

    expect(res.status).toBe(201);
    expect(res.body.application.id).toMatch(/^app_/);
    expect(res.body.application.status).toBe("submitted");
  });

  it("creates a transfer, flags >=20g for AML review, and allows partner redemption once cleared", async () => {
    // 1. Create 25g transfer (threshold >= 20g triggers manual_review)
    const createRes = await request(app).post("/gaas/transfers").send({
      metal: "gold",
      grams: 25,
      fulfillment: "counter_pickup",
      originCountry: "DE",
      destinationCountry: "EG",
      locationId: "loc_eg_cairo_naguib",
      recipientName: "Nour Hassan",
      recipientPhone: "+201001234567",
      recipientEmail: "nour@example.com",
      recipientIdType: "National ID",
      relationship: "Family",
      purpose: "Family support",
      sourceOfFunds: "Salary",
      senderName: "Omar Hassan",
      senderEmail: "omar@example.com",
    });

    expect(createRes.status).toBe(201);
    const transfer = createRes.body.transfer;
    expect(transfer.complianceStatus).toBe("manual_review");
    expect(transfer.redemptionCode).toMatch(/^AUR-/);
    expect(transfer.redemptionPin).toMatch(/^\d{6}$/);

    // 2. Track transfer publicly by redemption code
    const trackRes = await request(app).get(`/gaas/transfers/track/${transfer.redemptionCode}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.transfer.recipientName).toBe("Nour Hassan");
    expect(trackRes.body.transfer.grams).toBe(25);

    // 3. Attempting partner counter redemption while on manual_review must fail with 403
    const earlyRedeem = await request(app).post("/gaas/transfers/redeem").send({
      redemptionCode: transfer.redemptionCode,
      redemptionPin: transfer.redemptionPin,
      partnerLocationId: "loc_eg_cairo_naguib",
      govIdVerified: true,
    });
    expect(earlyRedeem.status).toBe(403);
    expect(earlyRedeem.body.error).toMatch(/compliance/i);

    // 4. Admin clears the transfer
    const adminLogin = await request(app).post("/auth/login").send({
      email: "admin@aurix.com",
      password: "AurixAdmin!2026",
    });
    const adminToken = adminLogin.body.token;

    const clearRes = await request(app)
      .post(`/admin/gaas/transfers/${transfer.id}/compliance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "cleared" });

    expect(clearRes.status).toBe(200);
    expect(clearRes.body.transfer.complianceStatus).toBe("cleared");

    // 5. Partner counter redemption now succeeds
    const redeemRes = await request(app).post("/gaas/transfers/redeem").send({
      redemptionCode: transfer.redemptionCode,
      redemptionPin: transfer.redemptionPin,
      partnerLocationId: "loc_eg_cairo_naguib",
      govIdVerified: true,
    });

    expect(redeemRes.status).toBe(200);
    expect(redeemRes.body.transfer.status).toBe("completed");
    expect(redeemRes.body.transfer.completedAt).toBeDefined();
  });
});
