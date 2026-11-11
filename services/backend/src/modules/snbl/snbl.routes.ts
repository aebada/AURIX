import { Router } from "express";
import { z } from "zod";
import { adjustBalance, getBalance, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";

export const snblRouter = Router();

export interface SnblPlan {
  id: string;
  userId: string;
  itemName: string;
  targetGrams: number;
  accumulatedGrams: number;
  merchantBonusDiscountPct: number; // e.g. 5% gold bonus from merchant partner
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
  createdAt: string;
}

const snblPlans = new Map<string, SnblPlan>();

const createPlanSchema = z.object({
  itemName: z.string().min(2),
  targetGrams: z.number().positive(),
  merchantBonusDiscountPct: z.number().default(5),
});

snblRouter.post("/plans", requireAuth, requireKycVerified, (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const parsed = createPlanSchema.parse(req.body);

    const plan: SnblPlan = {
      id: `snbl_${nextId("plan")}`,
      userId,
      itemName: parsed.itemName,
      targetGrams: parsed.targetGrams,
      accumulatedGrams: 0,
      merchantBonusDiscountPct: parsed.merchantBonusDiscountPct,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    };

    snblPlans.set(plan.id, plan);
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

const depositToPlanSchema = z.object({
  planId: z.string(),
  grams: z.number().positive(),
});

snblRouter.post("/deposit", requireAuth, requireKycVerified, (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { planId, grams } = depositToPlanSchema.parse(req.body);

    const plan = snblPlans.get(planId);
    if (!plan || plan.userId !== userId) {
      throw new ApiError(404, "SNBL plan not found");
    }

    const goldBal = getBalance(userId, "GOLD");
    if (goldBal.balance < grams) {
      throw new ApiError(400, "Insufficient gold balance to allocate to savings goal");
    }

    adjustBalance(userId, "GOLD", -grams);
    plan.accumulatedGrams = Number((plan.accumulatedGrams + grams).toFixed(4));

    if (plan.accumulatedGrams >= plan.targetGrams) {
      plan.status = "COMPLETED";
    }
    snblPlans.set(plan.id, plan);

    res.status(200).json({ plan });
  } catch (err) {
    next(err);
  }
});
