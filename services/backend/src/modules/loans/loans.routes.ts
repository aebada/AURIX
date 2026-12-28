import { Router } from "express";
import { z } from "zod";
import { adjustBalance, getBalance, db, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";
import { getLiveSpotPricePerGram } from "../market-data/quote-service.js";

export const loansRouter = Router();

export interface GoldBackedLoan {
  id: string;
  userId: string;
  collateralGrams: number;
  loanAmountEur: number;
  ltvPct: number; // e.g. 60 = 60%
  liquidationLtvPct: number; // e.g. 80 = 80%
  interestRatePct: number; // 0% Sharia Murabaha / fixed markup fee
  markupFeeEur: number;
  totalRepaymentDueEur: number;
  status: "ACTIVE" | "REPAID" | "LIQUIDATED";
  createdAt: string;
}

const activeLoans = new Map<string, GoldBackedLoan>();

const requestLoanSchema = z.object({
  collateralGrams: z.number().positive(),
  desiredLtvPct: z.number().min(10).max(70).default(60), // Cap at 70% LTV for safety
});

// Sharia-compliant gold-backed financing / Murabaha
loansRouter.post("/request", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { collateralGrams, desiredLtvPct } = requestLoanSchema.parse(req.body);

    const userGoldBal = getBalance(userId, "GOLD");
    if (userGoldBal.balance < collateralGrams) {
      throw new ApiError(400, `Insufficient unencumbered gold balance (needed: ${collateralGrams}g, available: ${userGoldBal.balance}g)`);
    }

    const { pricePerGram: goldEurPrice } = await getLiveSpotPricePerGram("GOLD", "EUR");
    const collateralValueEur = collateralGrams * goldEurPrice;
    const loanPrincipalEur = Number(((collateralValueEur * desiredLtvPct) / 100).toFixed(2));
    const fixedMarkupFeeEur = Number((loanPrincipalEur * 0.03).toFixed(2)); // Fixed 3% Murabaha administrative fee
    const totalDue = Number((loanPrincipalEur + fixedMarkupFeeEur).toFixed(2));

    // Lock gold collateral
    adjustBalance(userId, "GOLD", -collateralGrams);

    // Disburse fiat loan amount to user's wallet
    adjustBalance(userId, "FIAT", loanPrincipalEur);

    const loan: GoldBackedLoan = {
      id: `loan_${nextId("ln")}`,
      userId,
      collateralGrams,
      loanAmountEur: loanPrincipalEur,
      ltvPct: desiredLtvPct,
      liquidationLtvPct: 85,
      interestRatePct: 0, // Sharia compliant 0% interest
      markupFeeEur: fixedMarkupFeeEur,
      totalRepaymentDueEur: totalDue,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    };

    activeLoans.set(loan.id, loan);

    res.status(201).json({
      loan,
      balances: {
        fiat: getBalance(userId, "FIAT"),
        gold: getBalance(userId, "GOLD"),
      },
    });
  } catch (err) {
    next(err);
  }
});

loansRouter.get("/my-loans", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const loans = Array.from(activeLoans.values()).filter((l) => l.userId === userId);
  res.json({ loans });
});

const repayLoanSchema = z.object({
  loanId: z.string(),
});

loansRouter.post("/repay", requireAuth, requireKycVerified, (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { loanId } = repayLoanSchema.parse(req.body);

    const loan = activeLoans.get(loanId);
    if (!loan || loan.userId !== userId) {
      throw new ApiError(404, "Loan agreement not found");
    }

    if (loan.status !== "ACTIVE") {
      throw new ApiError(400, `Loan cannot be repaid in status ${loan.status}`);
    }

    const fiatBal = getBalance(userId, "FIAT");
    if (fiatBal.balance < loan.totalRepaymentDueEur) {
      throw new ApiError(400, `Insufficient fiat balance to settle loan (needed: €${loan.totalRepaymentDueEur}, available: €${fiatBal.balance})`);
    }

    // Deduct total repayment
    adjustBalance(userId, "FIAT", -loan.totalRepaymentDueEur);

    // Release collateral back to user's wallet
    adjustBalance(userId, "GOLD", loan.collateralGrams);

    loan.status = "REPAID";
    activeLoans.set(loan.id, loan);

    res.status(200).json({
      ok: true,
      loan,
      releasedCollateralGrams: loan.collateralGrams,
      balances: {
        fiat: getBalance(userId, "FIAT"),
        gold: getBalance(userId, "GOLD"),
      },
    });
  } catch (err) {
    next(err);
  }
});
