import { Router } from "express";
import { z } from "zod";
import { db, getBalance, adjustBalance, nextId, type Asset } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";
import { scoreTransactionFraud } from "../../lib/ai-service-client.js";
import {
  gramsToBpc,
  fiatToCents,
  getJournalByIdempotencyKey,
  getOrCreateSystemAccount,
  recordDoubleEntryJournal,
  syncUserAccountBalance,
} from "../../db/ledger-service.js";

export const walletRouter = Router();

const ASSETS: Asset[] = ["GOLD", "SILVER", "FIAT"];

walletRouter.get("/", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const balances = ASSETS.map((asset) => getBalance(userId, asset));
  res.json({ balances });
});

const transferSchema = z.object({
  toEmail: z.string().email(),
  asset: z.enum(["GOLD", "SILVER", "FIAT"]),
  amount: z.number().positive(),
});

// Internal wallet-to-wallet transfer only. AURIX does not move real
// money/metal here — this adjusts the platform-state entitlement ledger;
// a production system reconciles this against partner APIs.
walletRouter.post("/transfer", requireAuth, requireKycVerified, async (req, res, next) => {
  try {
    const { toEmail, asset, amount } = transferSchema.parse(req.body);
    const fromUserId = req.auth!.sub;
    const idempotencyKey = req.header("idempotency-key")?.trim() || undefined;

    if (idempotencyKey) {
      const existing = await getJournalByIdempotencyKey(idempotencyKey);
      if (existing) {
        return res.status(200).json({
          idempotentReplay: true,
          journalId: existing.id,
        });
      }
    }

    const toUserId = db.usersByEmail.get(toEmail.toLowerCase());
    const toUser = toUserId ? db.users.get(toUserId) : undefined;
    if (!toUser) throw new ApiError(404, "Recipient not found");
    if (toUser.id === fromUserId) {
      throw new ApiError(400, "Cannot transfer to yourself");
    }

    const senderBalance = getBalance(fromUserId, asset);
    if (senderBalance.balance < amount) {
      throw new ApiError(400, "Insufficient balance");
    }

    // AI Fraud Evaluation
    const amountAtomic = asset === "FIAT" ? fiatToCents(amount) : gramsToBpc(amount);
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const txsLast24h = db.transactions.filter(
      (t) =>
        (t.fromUserId === fromUserId || t.toUserId === fromUserId) &&
        new Date(t.createdAt).getTime() >= oneDayAgo,
    ).length;
    const isNewRecipient = !db.transactions.some(
      (t) => t.fromUserId === fromUserId && t.toUserId === toUser.id,
    );

    const fraudResult = await scoreTransactionFraud({
      userId: fromUserId,
      asset,
      amountAtomic: Number(amountAtomic),
      transactionsLast24h: txsLast24h,
      isNewRecipient,
    });

    const isHighRisk = fraudResult.riskLevel === "high";
    const toAtomic = (v: number) => (asset === "FIAT" ? fiatToCents(v) : gramsToBpc(v));

    const senderAcc = await syncUserAccountBalance(
      fromUserId,
      asset,
      toAtomic(senderBalance.balance),
    );
    const receiverAcc = isHighRisk
      ? await getOrCreateSystemAccount("system_omnibus", asset)
      : await syncUserAccountBalance(
          toUser.id,
          asset,
          toAtomic(getBalance(toUser.id, asset).balance),
        );

    const journal = await recordDoubleEntryJournal({
      idempotencyKey,
      txnType: "p2p_transfer",
      asset,
      aiFraudScore: fraudResult.riskScore,
      entries: [
        { accountId: senderAcc.id, direction: "DEBIT", amountAtomic },
        { accountId: receiverAcc.id, direction: "CREDIT", amountAtomic },
      ],
    });

    // Always debit sender to hold funds
    adjustBalance(fromUserId, asset, -amount);

    if (!isHighRisk) {
      // Normal transaction: credit recipient immediately
      adjustBalance(toUser.id, asset, amount);
    }

    const transaction = {
      id: nextId("txn"),
      type: "transfer" as const,
      fromUserId,
      toUserId: toUser.id,
      asset,
      amount,
      fee: 0,
      status: (isHighRisk ? "pending" : "settled") as "pending" | "settled",
      riskScore: fraudResult.riskScore,
      riskLevel: fraudResult.riskLevel,
      riskReasons: fraudResult.reasons,
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(transaction);

    res.status(201).json({
      transaction,
      journalId: journal.id,
      heldForReview: isHighRisk,
      message: isHighRisk ? "Transaction held for compliance review" : undefined,
    });
  } catch (err) {
    next(err);
  }
});

walletRouter.get("/transactions", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const transactions = db.transactions.filter(
    (t) => t.fromUserId === userId || t.toUserId === userId,
  );
  res.json({ transactions });
});
