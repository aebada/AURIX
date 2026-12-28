import { Router } from "express";
import { z } from "zod";
import { voucherAdapter } from "../../adapters/voucher.adapter.js";
import { adjustBalance, getBalance, db, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";
import { getLiveSpotPricePerGram } from "../market-data/quote-service.js";

export const vouchersRouter = Router();

// Public / Authenticated catalog of available merchant gift cards
vouchersRouter.get("/catalog", async (_req, res, next) => {
  try {
    const catalog = await voucherAdapter.getCatalog();
    res.json({ catalog });
  } catch (err) {
    next(err);
  }
});

const purchaseSchema = z.object({
  cardId: z.string(),
  amountFiat: z.number().positive(),
  paymentAsset: z.enum(["FIAT", "GOLD"]),
});

// Spend vaulted gold or fiat directly on international merchant gift cards
vouchersRouter.post("/purchase", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { cardId, amountFiat, paymentAsset } = purchaseSchema.parse(req.body);

    let requiredGrams = 0;

    if (paymentAsset === "GOLD") {
      const { pricePerGram: goldEurPerG } = await getLiveSpotPricePerGram("GOLD", "EUR");
      requiredGrams = Number((amountFiat / goldEurPerG).toFixed(4));
      const goldBal = getBalance(userId, "GOLD");
      if (goldBal.balance < requiredGrams) {
        throw new ApiError(400, `Insufficient gold balance (needed: ${requiredGrams}g, available: ${goldBal.balance}g)`);
      }
      adjustBalance(userId, "GOLD", -requiredGrams);
    } else {
      const fiatBal = getBalance(userId, "FIAT");
      if (fiatBal.balance < amountFiat) {
        throw new ApiError(400, `Insufficient fiat balance (needed: €${amountFiat}, available: €${fiatBal.balance})`);
      }
      adjustBalance(userId, "FIAT", -amountFiat);
    }

    const order = await voucherAdapter.issueCard({
      userId,
      cardId,
      amountFiat,
      paymentAsset,
      paidGrams: paymentAsset === "GOLD" ? requiredGrams : undefined,
    });

    // Record settled transaction
    db.transactions.push({
      id: nextId("txn"),
      type: "buy",
      fromUserId: userId,
      asset: paymentAsset,
      amount: paymentAsset === "GOLD" ? requiredGrams : amountFiat,
      fee: 0,
      status: "settled",
      partnerReference: order.orderId,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({
      order,
      balances: {
        fiat: getBalance(userId, "FIAT"),
        gold: getBalance(userId, "GOLD"),
      },
    });
  } catch (err) {
    next(err);
  }
});
