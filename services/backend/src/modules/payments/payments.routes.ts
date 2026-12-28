import { Router } from "express";
import { eq } from "drizzle-orm";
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
import { getDbClient } from "../../db/client.js";
import { adminAuditLogsTable, metalOrdersTable, pspEventsTable } from "../../db/schema.js";
import {
  fiatToCents,
  gramsToBpc,
  getJournalByIdempotencyKey,
  getOrCreateSystemAccount,
  recordDoubleEntryJournal,
  syncUserAccountBalance,
} from "../../db/ledger-service.js";

export const paymentsRouter = Router();

const topupSchema = z.object({
  amount: z.number().positive(),
});

// Dev/testing only: simulates a direct fiat top-up. Gated in production (RISK-04).
paymentsRouter.post("/topup", requireAuth, async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_TOPUP !== "true") {
      throw new ApiError(403, "Direct fiat topup is disabled in production");
    }

    const userId = req.auth!.sub;
    const { amount } = topupSchema.parse(req.body);
    const idempotencyKey = req.header("idempotency-key")?.trim() || undefined;

    if (idempotencyKey) {
      const existing = await getJournalByIdempotencyKey(idempotencyKey);
      if (existing) {
        return res.status(200).json({
          idempotentReplay: true,
          journalId: existing.id,
          balance: getBalance(userId, "FIAT"),
        });
      }
    }

    const prevFiat = getBalance(userId, "FIAT").balance;
    const userAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(prevFiat));
    const omnibusAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");
    const partnerRef = `mock-payment-provider-${nextId("ref")}`;

    await recordDoubleEntryJournal({
      idempotencyKey,
      txnType: "deposit",
      asset: "FIAT",
      partnerReference: partnerRef,
      entries: [
        { accountId: omnibusAcc.id, direction: "DEBIT", amountAtomic: fiatToCents(amount) },
        { accountId: userAcc.id, direction: "CREDIT", amountAtomic: fiatToCents(amount) },
      ],
    });

    adjustBalance(userId, "FIAT", amount);

    const transaction = {
      id: nextId("txn"),
      type: "deposit" as const,
      toUserId: userId,
      asset: "FIAT" as const,
      amount,
      fee: 0,
      status: "settled" as const,
      partnerReference: partnerRef,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({ transaction, balance: getBalance(userId, "FIAT") });
  } catch (err) {
    next(err);
  }
});

// Production: Create a Payment Intent via licensed PSP (Stripe/Tap)
const depositIntentSchema = z.object({
  amountCents: z.number().int().positive(),
  currency: z.string().default("EUR"),
  provider: z.enum(["stripe", "tap"]).optional(),
});

paymentsRouter.post("/deposit-intent", requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const parsed = depositIntentSchema.parse(req.body);

    const intent = await pspAdapter.createDepositIntent({
      userId,
      amountCents: parsed.amountCents,
      currency: parsed.currency,
      provider: parsed.provider,
    });

    res.status(201).json({ intent });
  } catch (err) {
    next(err);
  }
});

// Production: Request Bank/IBAN Payout
const payoutSchema = z.object({
  amountCents: z.number().int().positive(),
  currency: z.string().default("EUR"),
  destinationIban: z.string().min(15),
});

paymentsRouter.post("/payout", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const parsed = payoutSchema.parse(req.body);
    const requestedFiat = parsed.amountCents / 100;
    const idempotencyKey = req.header("idempotency-key")?.trim() || undefined;

    if (idempotencyKey) {
      const existing = await getJournalByIdempotencyKey(idempotencyKey);
      if (existing) {
        return res.status(200).json({
          idempotentReplay: true,
          journalId: existing.id,
          balance: getBalance(userId, "FIAT"),
        });
      }
    }

    const currentFiat = getBalance(userId, "FIAT");
    if (currentFiat.balance < requestedFiat) {
      throw new ApiError(400, "Insufficient fiat balance for payout");
    }

    const userAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(currentFiat.balance));
    const omnibusAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");

    const payout = await pspAdapter.createPayout({
      userId,
      amountCents: parsed.amountCents,
      currency: parsed.currency,
      destinationIban: parsed.destinationIban,
    });

    await recordDoubleEntryJournal({
      idempotencyKey,
      txnType: "withdrawal",
      asset: "FIAT",
      partnerReference: payout.payoutId,
      entries: [
        { accountId: userAcc.id, direction: "DEBIT", amountAtomic: BigInt(parsed.amountCents) },
        { accountId: omnibusAcc.id, direction: "CREDIT", amountAtomic: BigInt(parsed.amountCents) },
      ],
    });

    adjustBalance(userId, "FIAT", -requestedFiat);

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
  } catch (err) {
    next(err);
  }
});

// Production: Signed PSP Webhook (Stripe/Tap callbacks) with PostgreSQL idempotency
paymentsRouter.post("/webhook", async (req, res, next) => {
  try {
    const signature = (req.headers["stripe-signature"] || req.headers["x-psp-signature"]) as string;
    const rawBody =
      (req as typeof req & { rawBody?: string }).rawBody ??
      (typeof req.body === "string" ? req.body : JSON.stringify(req.body));

    if (!pspAdapter.verifyWebhookSignature(rawBody, signature)) {
      throw new ApiError(401, "Invalid PSP webhook signature");
    }

    const event = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as PspWebhookEvent;
    const dbClient = await getDbClient();

    if (event.id) {
      const seen = await dbClient
        .select()
        .from(pspEventsTable)
        .where(eq(pspEventsTable.eventId, event.id));
      if (seen && seen.length > 0) {
        return res.status(200).json({ ok: true, duplicate: true, eventId: event.id });
      }
    }

    if (event.type === "payment_intent.succeeded") {
      const payment = event.data.object;
      const userId = payment.metadata?.aurixUserId || payment.metadata?.userId;
      if (!userId) {
        throw new ApiError(400, "Missing user reference in payment intent metadata");
      }

      const fiatAmount = Number((payment.amount / 100).toFixed(2));
      const amountCents = BigInt(Math.round(payment.amount));

      const prevFiat = getBalance(userId, "FIAT").balance;
      const userAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(prevFiat));
      const omnibusAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");

      if (event.id) {
        await dbClient.insert(pspEventsTable).values({
          eventId: event.id,
          provider: "stripe",
          eventType: event.type,
          userId,
          amountCents,
          currency: (payment.currency || "EUR").toUpperCase(),
          status: "processed",
        });
      }

      await recordDoubleEntryJournal({
        idempotencyKey: event.id ? `psp_evt_${event.id}` : undefined,
        txnType: "deposit",
        asset: "FIAT",
        partnerReference: payment.id,
        entries: [
          { accountId: omnibusAcc.id, direction: "DEBIT", amountAtomic: amountCents },
          { accountId: userAcc.id, direction: "CREDIT", amountAtomic: amountCents },
        ],
      });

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
        const paidNote =
          "Fiat reservation paid via PSP webhook — allocation pending certification. Never mints BPC from webhook.";
        if (metalOrder && metalOrder.status === "quoted") {
          updateMetalOrder(metalOrder.id, {
            status: "paid",
            note: paidNote,
          });
        }
        await dbClient
          .update(metalOrdersTable)
          .set({ status: "paid", note: paidNote, updatedAt: new Date() })
          .where(eq(metalOrdersTable.id, metalOrderId));
      }

      return res.status(200).json({ ok: true, credited: fiatAmount, userId });
    }

    if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
      const charge = event.data.object;
      const userId = charge.metadata?.aurixUserId || charge.metadata?.userId || null;
      const fiatAmount = Number((charge.amount / 100).toFixed(2));
      const amountCents = BigInt(Math.round(charge.amount));

      if (event.id) {
        await dbClient.insert(pspEventsTable).values({
          eventId: event.id,
          provider: "stripe",
          eventType: event.type,
          userId,
          amountCents,
          currency: (charge.currency || "EUR").toUpperCase(),
          status: event.type === "charge.dispute.created" ? "disputed" : "refunded",
        });
      }

      let reversed = false;
      if (event.type === "charge.refunded" && userId) {
        const currentFiat = getBalance(userId, "FIAT").balance;
        if (currentFiat >= fiatAmount) {
          const userAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(currentFiat));
          const omnibusAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");
          await recordDoubleEntryJournal({
            idempotencyKey: event.id ? `psp_rev_${event.id}` : undefined,
            txnType: "reversal",
            asset: "FIAT",
            partnerReference: charge.id,
            entries: [
              { accountId: userAcc.id, direction: "DEBIT", amountAtomic: amountCents },
              { accountId: omnibusAcc.id, direction: "CREDIT", amountAtomic: amountCents },
            ],
          });
          adjustBalance(userId, "FIAT", -fiatAmount);
          reversed = true;
        }
      }

      await dbClient.insert(adminAuditLogsTable).values({
        id: nextId("aud"),
        actorId: "system_psp_webhook",
        action: event.type === "charge.dispute.created" ? "psp_dispute_opened" : "psp_charge_refunded",
        targetType: "user",
        targetId: userId ?? charge.id,
        previousValue: null,
        newValue: JSON.stringify({
          eventId: event.id,
          chargeId: charge.id,
          amountEur: fiatAmount,
          reversed,
        }),
      });

      return res.status(200).json({
        ok: true,
        handled: event.type,
        reversed,
        complianceLogged: true,
      });
    }

    res.status(200).json({ ok: true, ignored: event.type });
  } catch (err) {
    next(err);
  }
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
    const idempotencyKey = req.header("idempotency-key")?.trim() || undefined;

    if (idempotencyKey) {
      const existing = await getJournalByIdempotencyKey(`${idempotencyKey}:fiat`);
      if (existing) {
        return res.status(200).json({
          idempotentReplay: true,
          journalId: existing.id,
          balances: {
            fiat: getBalance(userId, "FIAT"),
            [asset.toLowerCase()]: getBalance(userId, asset),
          },
        });
      }
    }

    const effectivePrice = quoteId
      ? (await consumePriceQuote(quoteId, currency)).pricePerGram
      : (await getLiveSpotPricePerGram(asset, currency)).pricePerGram;

    const fiatBalance = getBalance(userId, "FIAT");
    if (fiatBalance.balance < fiatAmount) {
      throw new ApiError(400, "Insufficient fiat balance");
    }

    const fee = Number((fiatAmount * SPREAD_PCT).toFixed(2));
    const netFiat = Number((fiatAmount - fee).toFixed(2));
    const unitsPurchased = Number((netFiat / effectivePrice).toFixed(4));

    const fiatTotalCents = fiatToCents(fiatAmount);
    const feeCents = fiatToCents(fee);
    const netFiatCents = fiatTotalCents - feeCents;
    const metalBpc = gramsToBpc(unitsPurchased);

    const userFiatAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(fiatBalance.balance));
    const omnibusFiatAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");
    const feeRevenueAcc = await getOrCreateSystemAccount("fee_revenue", "FIAT");

    const prevMetal = getBalance(userId, asset).balance;
    const userMetalAcc = await syncUserAccountBalance(userId, asset, gramsToBpc(prevMetal));
    const omnibusMetalAcc = await getOrCreateSystemAccount("system_omnibus", asset);

    const partnerRef = `mock-vault-${nextId("ref")}`;

    // Leg 1: Balanced FIAT double-entry (User DEBIT -> Omnibus CREDIT + Fee Revenue CREDIT)
    const fiatEntries: Array<{ accountId: string; direction: "DEBIT" | "CREDIT"; amountAtomic: bigint }> = [
      { accountId: userFiatAcc.id, direction: "DEBIT", amountAtomic: fiatTotalCents },
      { accountId: omnibusFiatAcc.id, direction: "CREDIT", amountAtomic: netFiatCents },
    ];
    if (feeCents > 0n) {
      fiatEntries.push({ accountId: feeRevenueAcc.id, direction: "CREDIT", amountAtomic: feeCents });
    }

    const fiatJournal = await recordDoubleEntryJournal({
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:fiat` : undefined,
      txnType: "buy_metal",
      asset: "FIAT",
      quoteId,
      partnerReference: partnerRef,
      entries: fiatEntries,
    });

    // Leg 2: Balanced Metal double-entry (Omnibus DEBIT -> User CREDIT)
    const metalJournal = await recordDoubleEntryJournal({
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:metal` : undefined,
      txnType: "buy_metal",
      asset,
      quoteId,
      partnerReference: partnerRef,
      entries: [
        { accountId: omnibusMetalAcc.id, direction: "DEBIT", amountAtomic: metalBpc },
        { accountId: userMetalAcc.id, direction: "CREDIT", amountAtomic: metalBpc },
      ],
    });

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
      partnerReference: partnerRef,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({
      transaction,
      journals: { fiat: fiatJournal.id, metal: metalJournal.id },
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
    const idempotencyKey = req.header("idempotency-key")?.trim() || undefined;

    if (idempotencyKey) {
      const existing = await getJournalByIdempotencyKey(`${idempotencyKey}:metal`);
      if (existing) {
        return res.status(200).json({
          idempotentReplay: true,
          journalId: existing.id,
          balances: {
            fiat: getBalance(userId, "FIAT"),
            [asset.toLowerCase()]: getBalance(userId, asset),
          },
        });
      }
    }

    const effectivePrice = quoteId
      ? (await consumePriceQuote(quoteId, currency)).pricePerGram
      : (await getLiveSpotPricePerGram(asset, currency)).pricePerGram;

    const assetBalance = getBalance(userId, asset);
    if (assetBalance.balance < units) {
      throw new ApiError(400, `Insufficient ${asset.toLowerCase()} balance`);
    }

    const grossFiat = Number((units * effectivePrice).toFixed(2));
    const fee = Number((grossFiat * SPREAD_PCT).toFixed(2));
    const netFiat = Number((grossFiat - fee).toFixed(2));

    const metalBpc = gramsToBpc(units);
    const grossCents = fiatToCents(grossFiat);
    const feeCents = fiatToCents(fee);
    const netCents = grossCents - feeCents;

    const userMetalAcc = await syncUserAccountBalance(userId, asset, gramsToBpc(assetBalance.balance));
    const omnibusMetalAcc = await getOrCreateSystemAccount("system_omnibus", asset);

    const prevFiat = getBalance(userId, "FIAT").balance;
    const userFiatAcc = await syncUserAccountBalance(userId, "FIAT", fiatToCents(prevFiat));
    const omnibusFiatAcc = await getOrCreateSystemAccount("system_omnibus", "FIAT");
    const feeRevenueAcc = await getOrCreateSystemAccount("fee_revenue", "FIAT");

    const partnerRef = `mock-vault-${nextId("ref")}`;

    // Leg 1: Balanced Metal double-entry (User DEBIT -> Omnibus CREDIT)
    const metalJournal = await recordDoubleEntryJournal({
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:metal` : undefined,
      txnType: "sell_metal",
      asset,
      quoteId,
      partnerReference: partnerRef,
      entries: [
        { accountId: userMetalAcc.id, direction: "DEBIT", amountAtomic: metalBpc },
        { accountId: omnibusMetalAcc.id, direction: "CREDIT", amountAtomic: metalBpc },
      ],
    });

    // Leg 2: Balanced FIAT double-entry (Omnibus DEBIT -> User CREDIT + Fee Revenue CREDIT)
    const fiatEntries: Array<{ accountId: string; direction: "DEBIT" | "CREDIT"; amountAtomic: bigint }> = [
      { accountId: omnibusFiatAcc.id, direction: "DEBIT", amountAtomic: grossCents },
      { accountId: userFiatAcc.id, direction: "CREDIT", amountAtomic: netCents },
    ];
    if (feeCents > 0n) {
      fiatEntries.push({ accountId: feeRevenueAcc.id, direction: "CREDIT", amountAtomic: feeCents });
    }

    const fiatJournal = await recordDoubleEntryJournal({
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:fiat` : undefined,
      txnType: "sell_metal",
      asset: "FIAT",
      quoteId,
      partnerReference: partnerRef,
      entries: fiatEntries,
    });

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
      partnerReference: partnerRef,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({
      transaction,
      journals: { metal: metalJournal.id, fiat: fiatJournal.id },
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
