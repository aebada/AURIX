import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db, getBalance } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import * as priceProviderMod from "../../../providers/price/index.js";

describe("Corporate Wallets, Split Payroll & Family Sub-Wallets (F-401, ADR-003)", () => {
  const app = createApp();
  let ownerToken: string;
  const ownerId = "usr_corp_ceo";
  const empId = "usr_employee_01";

  beforeEach(() => {
    // Setup CEO account
    db.users.set(ownerId, {
      id: ownerId,
      email: "ceo@acmecorp.com",
      fullName: "Acme CEO",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.set(`${ownerId}:FIAT`, {
      userId: ownerId,
      asset: "FIAT",
      balance: 10000,
      balanceAtomic: "1000000",
    });

    db.balances.set(`${ownerId}:GOLD`, {
      userId: ownerId,
      asset: "GOLD",
      balance: 50.0,
      balanceAtomic: "500000",
    });

    // Setup Employee account
    db.users.set(empId, {
      id: empId,
      email: "dev@acmecorp.com",
      fullName: "Acme Engineer",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.delete(`${empId}:GOLD`);
    db.balances.delete(`${empId}:FIAT`);

    ownerToken = signToken({
      sub: ownerId,
      email: "ceo@acmecorp.com",
    });

    vi.spyOn(priceProviderMod, "getPriceProvider").mockReturnValue({
      id: "gold-api.com",
      async getQuote(metal, quoteCurrency = "EUR") {
        return {
          metal,
          pricePerGram: metal === "gold" ? 100.0 : 1.2,
          pricePerOunce: metal === "gold" ? 3110.35 : 37.32,
          quoteCurrency,
          asOf: new Date().toISOString(),
          kind: "indicative_spot",
          reference: "LBMA",
          source: "gold-api.com+open.er-api.com",
          liveCustody: false,
        };
      },
      async getQuotes(quoteCurrency = "EUR") {
        return [
          await this.getQuote("gold", quoteCurrency),
          await this.getQuote("silver", quoteCurrency),
        ];
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("POST /business/register creates corporate account with registration details", async () => {
    const res = await request(app)
      .post("/business/register")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        companyName: "Acme Bullion Logistics GmbH",
        registrationNumber: "HRB-998822",
        country: "DE",
      });

    expect(res.status).toBe(201);
    expect(res.body.corporateAccount).toBeDefined();
    expect(res.body.corporateAccount.id).toMatch(/^corp_/);
    expect(res.body.corporateAccount.companyName).toBe("Acme Bullion Logistics GmbH");
  });

  it("POST /business/payroll/execute executes split compensation in EUR + physical gold grams", async () => {
    // 1. Register corp
    const corpRes = await request(app)
      .post("/business/register")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        companyName: "Acme Labs",
        registrationNumber: "HRB-112233",
        country: "DE",
      });

    const corpId = corpRes.body.corporateAccount.id;

    // 2. Execute payroll: 2000 EUR total, 20% in gold = 400 EUR in gold (4 grams @ 100 EUR/g live spot), 1600 in fiat
    const payRes = await request(app)
      .post("/business/payroll/execute")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        corporateAccountId: corpId,
        employees: [
          {
            email: "dev@acmecorp.com",
            fiatAmount: 2000,
            goldSplitPct: 20,
          },
        ],
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.ok).toBe(true);
    expect(payRes.body.totalDisbursedFiat).toBe(2000);
    expect(payRes.body.goldPriceEurPerGram).toBe(100);

    // Verify employee received split compensation
    const empFiat = getBalance(empId, "FIAT");
    const empGold = getBalance(empId, "GOLD");
    expect(empFiat.balance).toBe(1600);
    expect(empGold.balance).toBe(4);

    // Verify corporate balance was debited
    const ceoFiat = getBalance(ownerId, "FIAT");
    expect(ceoFiat.balance).toBe(8000);
  });

  it("POST /family/members and POST /family/gift-gold allows parent to setup and gift bullion to family sub-wallet", async () => {
    const memberRes = await request(app)
      .post("/family/members")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        memberEmail: "dev@acmecorp.com",
        memberName: "Alex Junior",
        monthlyAllowanceEur: 250,
        goldGiftEnabled: true,
      });

    expect(memberRes.status).toBe(201);
    const subWalletId = memberRes.body.subWallet.id;

    // Gift 2.5 grams of physical gold
    const giftRes = await request(app)
      .post("/family/gift-gold")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        subWalletId,
        grams: 2.5,
      });

    expect(giftRes.status).toBe(200);
    expect(giftRes.body.gramsGifted).toBe(2.5);

    const empGold = getBalance(empId, "GOLD");
    expect(empGold.balance).toBe(2.5);
  });
});
