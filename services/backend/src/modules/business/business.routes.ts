import { Router } from "express";
import { z } from "zod";
import { db, adjustBalance, getBalance, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";
import { getLiveSpotPricePerGram } from "../market-data/quote-service.js";

export const businessRouter = Router();

export interface CorporateAccount {
  id: string;
  ownerUserId: string;
  companyName: string;
  registrationNumber: string;
  country: string;
  verified: boolean;
  createdAt: string;
}

export interface PayrollEmployee {
  email: string;
  fiatAmount: number;
  goldSplitPct: number; // e.g. 20 = 20% in gold, 80% in fiat
}

const corporateAccounts = new Map<string, CorporateAccount>();

const registerCompanySchema = z.object({
  companyName: z.string().min(2),
  registrationNumber: z.string().min(3),
  country: z.string().min(2),
});

businessRouter.post("/register", requireAuth, requireKycVerified, (req, res) => {
  const userId = req.auth!.sub;
  const parsed = registerCompanySchema.parse(req.body);

  const corp: CorporateAccount = {
    id: `corp_${nextId("comp")}`,
    ownerUserId: userId,
    companyName: parsed.companyName,
    registrationNumber: parsed.registrationNumber,
    country: parsed.country,
    verified: true,
    createdAt: new Date().toISOString(),
  };

  corporateAccounts.set(corp.id, corp);
  res.status(201).json({ corporateAccount: corp });
});

const payrollSchema = z.object({
  corporateAccountId: z.string(),
  employees: z.array(
    z.object({
      email: z.string().email(),
      fiatAmount: z.number().positive(),
      goldSplitPct: z.number().min(0).max(100),
    }),
  ),
});

// Split Payroll Execution: Dispatches dual fiat & vaulted gold compensation
businessRouter.post("/payroll/execute", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { corporateAccountId, employees } = payrollSchema.parse(req.body);

    const corp = corporateAccounts.get(corporateAccountId);
    if (!corp || corp.ownerUserId !== userId) {
      throw new ApiError(403, "Unauthorized corporate account access");
    }

    const totalFiat = employees.reduce((sum, e) => sum + e.fiatAmount, 0);
    const corporateFiatBal = getBalance(userId, "FIAT");

    if (corporateFiatBal.balance < totalFiat) {
      throw new ApiError(400, `Insufficient fiat balance for payroll (needed: €${totalFiat}, available: €${corporateFiatBal.balance})`);
    }

    const hasGoldSplit = employees.some((e) => e.goldSplitPct > 0);
    const goldPriceEurPerGram = hasGoldSplit
      ? (await getLiveSpotPricePerGram("GOLD", "EUR")).pricePerGram
      : 0;

    // Deduct corporate fiat balance
    adjustBalance(userId, "FIAT", -totalFiat);

    const results = [];

    for (const emp of employees) {
      // Find recipient user
      const recipient = Array.from(db.users.values()).find((u) => u.email === emp.email);
      const goldPortionEur = (emp.fiatAmount * emp.goldSplitPct) / 100;
      const fiatPortionEur = emp.fiatAmount - goldPortionEur;
      const goldGrams =
        goldPortionEur > 0 ? Number((goldPortionEur / goldPriceEurPerGram).toFixed(4)) : 0;

      if (recipient) {
        if (fiatPortionEur > 0) {
          adjustBalance(recipient.id, "FIAT", fiatPortionEur);
        }
        if (goldGrams > 0) {
          adjustBalance(recipient.id, "GOLD", goldGrams);
        }
      }

      results.push({
        email: emp.email,
        fiatPaid: fiatPortionEur,
        goldGramsPaid: goldGrams,
        recipientFound: Boolean(recipient),
      });
    }

    res.status(200).json({
      ok: true,
      totalDisbursedFiat: totalFiat,
      goldPriceEurPerGram: hasGoldSplit ? goldPriceEurPerGram : undefined,
      employeesProcessed: results.length,
      results,
    });
  } catch (err) {
    next(err);
  }
});
