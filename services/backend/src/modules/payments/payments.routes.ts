import { Router } from "express";
import { z } from "zod";
import { adjustBalance, getBalance, nextId, db, updateMetalOrder } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";
import {
  consumePriceQuote,
  getLiveSpotPricePerGram,
} from "../market-data/quote-service.js";
import { pspAdapter, type PspWebhookEvent } from "../../adapters/psp.adapter.js";

export const paymentsRouter = Router();

const topupSchema = z.object({
  amount: z.number().positive(),
});

// Dev/testing only: simulates a direct fiat top-up. Gated in production (RISK-04).
paymentsRouter.post("/topup", requireAuth, (req, res) => {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_TOPUP !== "true") {
    throw new ApiError(403, "Direct fiat topup is disabled in production");
  }

  const userId = req.auth!.sub;
  const { amount } = topupSchema.parse(req.body);

  adjustBalance(userId, "FIAT", amount);

  const transaction = {
    id: nextId("txn"),
    type: "deposit" as const,
    toUserId: userId,
    asset: "FIAT" as const,
    amount,
    fee: 0,
    status: "settled" as const,
    partnerReference: `mock-payment-provider-${nextId("ref")}`,
    createdAt: new Date().toISOString(),
  };
  db.transactions.push(transaction);

  res.status(201).json({ transaction, balance: getBalance(userId, "FIAT") });
});

// Production: Create a Payment Intent via licensed PSP (Stripe/Tap)
const depositIntentSchema = z.object({
  amountCents: z.number().int().positive(),
  currency: z.string().default("EUR"),
  provider: z.enum(["stripe", "tap"]).optional(),
});

paymentsRouter.post("/deposit-intent", requireAuth, async (req, res) => {
  const userId = req.auth!.sub;
  const parsed = depositIntentSchema.parse(req.body);

  const intent = await pspAdapter.createDepositIntent({
    userId,
    amountCents: parsed.amountCents,
    currency: parsed.currency,
    provider: parsed.provider,
  });

  res.status(201).json({ intent });
});

// Production: Request Bank/IBAN Payout
const payoutSchema = z.object({
  amountCents: z.number().int().positive(),
  currency: z.string().default("EUR"),
  destinationIban: z.string().min(15),
});

paymentsRouter.post("/payout", requireAuth, requireKycVerified, async (req, res) => {
  const userId = req.auth!.sub;
  const parsed = payoutSchema.parse(req.body);
  const requestedFiat = parsed.amountCents / 100;

  const currentFiat = getBalance(userId, "FIAT");
  if (currentFiat.balance < requestedFiat) {
    throw new ApiError(400, "Insufficient fiat balance for payout");
  }

  // Deduct fiat balance
  adjustBalance(userId, "FIAT", -requestedFiat);

  const payout = await pspAdapter.createPayout({
    userId,
    amountCents: parsed.amountCents,
    currency: parsed.currency,
    destinationIban: parsed.destinationIban,
  });

  const transaction = {
    id: nextId("txn"),
    type: "transfer" as const,
    fromUserId: userId,
    asset: "FIAT" as const,
    amount: requestedFiat,
    fee: 0,
    status: "settled" as const,
    partnerReference: payout.payoutId,
    createdAt: new Date().toISOString(),
  };
  db.transactions.push(transaction);

  res.status(201).json({
    payout,
    transaction,
    balance: getBalance(userId, "FIAT"),
  });
});

// Production: Signed PSP Webhook (Stripe/Tap callbacks)
paymentsRouter.post("/webhook", (req, res) => {
  const signature = (req.headers["stripe-signature"] || req.headers["x-psp-signature"]) as string;
  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);

  if (!pspAdapter.verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(401, "Invalid PSP webhook signature");
  }

  const event = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as PspWebhookEvent;

  if (event.type === "payment_intent.succeeded") {
    const payment = event.data.object;
    const userId = payment.metadata?.aurixUserId || payment.metadata?.userId;
    if (!userId) {
      throw new ApiError(400, "Missing user reference in payment intent metadata");
    }

    const fiatAmount = Number((payment.amount / 100).toFixed(2));
    adjustBalance(userId, "FIAT", fiatAmount);

    const transaction = {
      id: nextId("txn"),
      type: "deposit" as const,
      toUserId: userId,
      asset: "FIAT" as const,
      amount: fiatAmount,
      fee: 0,
      status: "settled" as const,
      partnerReference: payment.id,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    const metalOrderId = payment.metadata?.metalOrderId || payment.metadata?.orderId;
    if (metalOrderId) {
      const metalOrder = db.metalOrders.find((o) => o.id === metalOrderId);
      if (metalOrder && metalOrder.status === "quoted") {
        updateMetalOrder(metalOrder.id, {
          status: "paid",
          note: "Fiat reservation paid via PSP webhook — allocation pending certification. Never mints BPC from webhook.",
        });
      }
    }

    return res.status(200).json({ ok: true, credited: fiatAmount, userId });
  }

  res.status(200).json({ ok: true, ignored: event.type });
});

const SPREAD_PCT = 0.005;

// Server-authoritative buy schema: pricePerUnit is optional/ignored from client,
// and quoteId can be passed to lock in a specific 30s quote (RISK-01).
const buySchema = z.object({
  asset: z.enum(["GOLD", "SILVER"]),
  fiatAmount: z.number().positive(),
  currency: z.enum(["EUR", "USD"]).default("EUR"),
  pricePerUnit: z.number().positive().optional(),
  quoteId: z.string().optional(),
});

paymentsRouter.post("/buy", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { asset, fiatAmount, currency, quoteId } = buySchema.parse(req.body);

    const effectivePrice = quoteId
      ? consumePriceQuote(quoteId, currency).pricePerGram
      : (await getLiveSpotPricePerGram(asset, currency)).pricePerGram;

    const fiatBalance = getBalance(userId, "FIAT");
    if (fiatBalance.balance < fiatAmount) {
      throw new ApiError(400, "Insufficient fiat balance");
    }

    const fee = Number((fiatAmount * SPREAD_PCT).toFixed(2));
    const netFiat = fiatAmount - fee;
    const unitsPurchased = Number((netFiat / effectivePrice).toFixed(4));

    adjustBalance(userId, "FIAT", -fiatAmount);
    adjustBalance(userId, asset, unitsPurchased);

    const transaction = {
      id: nextId("txn"),
      type: "buy" as const,
      toUserId: userId,
      asset,
      amount: unitsPurchased,
      fee,
      status: "settled" as const,
      partnerReference: `mock-vault-${nextId("ref")}`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({
      transaction,
      executionPricePerGram: effectivePrice,
      currency,
      balances: {
        fiat: getBalance(userId, "FIAT"),
        [asset.toLowerCase()]: getBalance(userId, asset),
      },
    });
  } catch (err) {
    next(err);
  }
});

const sellSchema = z.object({
  asset: z.enum(["GOLD", "SILVER"]),
  units: z.number().positive(),
  currency: z.enum(["EUR", "USD"]).default("EUR"),
  pricePerUnit: z.number().positive().optional(),
  quoteId: z.string().optional(),
});

paymentsRouter.post("/sell", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { asset, units, currency, quoteId } = sellSchema.parse(req.body);

    const effectivePrice = quoteId
      ? consumePriceQuote(quoteId, currency).pricePerGram
      : (await getLiveSpotPricePerGram(asset, currency)).pricePerGram;

    const assetBalance = getBalance(userId, asset);
    if (assetBalance.balance < units) {
      throw new ApiError(400, `Insufficient ${asset.toLowerCase()} balance`);
    }

    const grossFiat = units * effectivePrice;
    const fee = Number((grossFiat * SPREAD_PCT).toFixed(2));
    const netFiat = Number((grossFiat - fee).toFixed(2));

    adjustBalance(userId, asset, -units);
    adjustBalance(userId, "FIAT", netFiat);

    const transaction = {
      id: nextId("txn"),
      type: "sell" as const,
      fromUserId: userId,
      asset,
      amount: units,
      fee,
      status: "settled" as const,
      partnerReference: `mock-vault-${nextId("ref")}`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({
      transaction,
      executionPricePerGram: effectivePrice,
      currency,
      balances: {
        fiat: getBalance(userId, "FIAT"),
        [asset.toLowerCase()]: getBalance(userId, asset),
      },
    });
  } catch (err) {
    next(err);
  }
});
