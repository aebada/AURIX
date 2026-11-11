import { Router } from "express";
import { z } from "zod";
import { db, getBalance, type Asset } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { getPortfolioInsights } from "../../lib/ai-service-client.js";

export const insightsRouter = Router();

const ASSETS: Asset[] = ["GOLD", "SILVER", "FIAT"];

insightsRouter.get("/portfolio", requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const balances = ASSETS.map((asset) => {
      const b = getBalance(userId, asset);
      return { asset: b.asset, balance: b.balance };
    });

    const result = await getPortfolioInsights(balances);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const savingsNudgeSchema = z.object({
  targetGrams: z.number().positive().default(10),
});

insightsRouter.post("/savings-nudge", requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { targetGrams } = savingsNudgeSchema.parse(req.body);
    const goldBal = getBalance(userId, "GOLD").balance;

    const percentComplete = Math.min(100, Math.round((goldBal / targetGrams) * 100));
    const message =
      percentComplete >= 100
        ? `Congratulations! You reached your savings target of ${targetGrams}g Gold.`
        : `You are ${percentComplete}% of the way to your ${targetGrams}g Gold goal (${goldBal.toFixed(2)}g saved).`;

    res.json({
      targetGrams,
      currentGrams: goldBal,
      percentComplete,
      message,
    });
  } catch (err) {
    next(err);
  }
});
