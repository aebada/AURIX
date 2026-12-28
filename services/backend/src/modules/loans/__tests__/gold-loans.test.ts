import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";
import { db, getBalance } from "../../../data/mock-db.js";
import { signToken } from "../../../lib/jwt.js";
import * as priceProviderMod from "../../../providers/price/index.js";

describe("Save-Now-Buy-Later (SNBL) & Sharia Gold Loans (F-403)", () => {
  const app = createApp();
  let token: string;
  const userId = "usr_loan_borrower";

  beforeEach(() => {
    db.users.set(userId, {
      id: userId,
      email: "borrower@aurix.gold",
      fullName: "Loan Borrower",
      passwordHash: "hash123",
      role: "user",
      kycStatus: "verified",
      createdAt: new Date().toISOString(),
    });

    db.balances.set(`${userId}:GOLD`, {
      userId,
      asset: "GOLD",
      balance: 20.0,
      balanceAtomic: "200000",
    });

    db.balances.set(`${userId}:FIAT`, {
      userId,
      asset: "FIAT",
      balance: 200,
      balanceAtomic: "20000",
    });

    token = signToken({
      sub: userId,
      email: "borrower@aurix.gold",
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

  it("POST /loans/request locks gold collateral and disburses Sharia Murabaha financing at 60% LTV", async () => {
    // 10 grams of gold @ €100/g live spot = €1000 collateral value.
    // 60% LTV = €600 loan disbursed. 3% Murabaha fee = €18.00. Total due = €618.00.
    const res = await request(app)
      .post("/loans/request")
      .set("Authorization", `Bearer ${token}`)
      .send({
        collateralGrams: 10,
        desiredLtvPct: 60,
      });

    expect(res.status).toBe(201);
    expect(res.body.loan).toBeDefined();
    expect(res.body.loan.loanAmountEur).toBe(600);
    expect(res.body.loan.interestRatePct).toBe(0); // Sharia 0% interest
    expect(res.body.loan.totalRepaymentDueEur).toBe(618);

    // Collateral was deducted
    const goldBal = getBalance(userId, "GOLD");
    expect(goldBal.balance).toBe(10);

    // Fiat was disbursed
    const fiatBal = getBalance(userId, "FIAT");
    expect(fiatBal.balance).toBe(800); // 200 initial + 600 disbursed
  });

  it("POST /loans/repay settles debt and unlocks vaulted gold collateral back to wallet", async () => {
    // 1. Borrow
    const borrowRes = await request(app)
      .post("/loans/request")
      .set("Authorization", `Bearer ${token}`)
      .send({
        collateralGrams: 5,
        desiredLtvPct: 50,
      });
    const loanId = borrowRes.body.loan.id;

    // 2. Repay
    const repayRes = await request(app)
      .post("/loans/repay")
      .set("Authorization", `Bearer ${token}`)
      .send({ loanId });

    expect(repayRes.status).toBe(200);
    expect(repayRes.body.ok).toBe(true);
    expect(repayRes.body.loan.status).toBe("REPAID");
    expect(repayRes.body.releasedCollateralGrams).toBe(5);

    // Verify gold returned
    const goldBal = getBalance(userId, "GOLD");
    expect(goldBal.balance).toBe(20);
  });

  it("POST /snbl/plans and POST /snbl/deposit tracks target bullion accumulation for merchant discount", async () => {
    const planRes = await request(app)
      .post("/snbl/plans")
      .set("Authorization", `Bearer ${token}`)
      .send({
        itemName: "1oz Gold Sovereign",
        targetGrams: 31.1,
        merchantBonusDiscountPct: 7,
      });

    expect(planRes.status).toBe(201);
    const planId = planRes.body.plan.id;

    // Deposit 5 grams
    const depRes = await request(app)
      .post("/snbl/deposit")
      .set("Authorization", `Bearer ${token}`)
      .send({
        planId,
        grams: 5,
      });

    expect(depRes.status).toBe(200);
    expect(depRes.body.plan.accumulatedGrams).toBe(5);
    expect(depRes.body.plan.status).toBe("ACTIVE");
  });
});
