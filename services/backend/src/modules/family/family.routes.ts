import { Router } from "express";
import { z } from "zod";
import { db, adjustBalance, getBalance, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";

export const familyRouter = Router();

export interface FamilySubWallet {
  id: string;
  parentUserId: string;
  memberEmail: string;
  memberName: string;
  monthlyAllowanceEur: number;
  goldGiftEnabled: boolean;
  createdAt: string;
}

const familyWallets = new Map<string, FamilySubWallet>();

const addMemberSchema = z.object({
  memberEmail: z.string().email(),
  memberName: z.string().min(2),
  monthlyAllowanceEur: z.number().nonnegative(),
  goldGiftEnabled: z.boolean().default(true),
});

familyRouter.post("/members", requireAuth, requireKycVerified, (req, res) => {
  const userId = req.auth!.sub;
  const parsed = addMemberSchema.parse(req.body);

  const subWallet: FamilySubWallet = {
    id: `fam_${nextId("sub")}`,
    parentUserId: userId,
    memberEmail: parsed.memberEmail,
    memberName: parsed.memberName,
    monthlyAllowanceEur: parsed.monthlyAllowanceEur,
    goldGiftEnabled: parsed.goldGiftEnabled,
    createdAt: new Date().toISOString(),
  };

  familyWallets.set(subWallet.id, subWallet);
  res.status(201).json({ subWallet });
});

familyRouter.get("/members", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const members = Array.from(familyWallets.values()).filter((w) => w.parentUserId === userId);
  res.json({ members });
});

const giftGoldSchema = z.object({
  subWalletId: z.string(),
  grams: z.number().positive(),
});

familyRouter.post("/gift-gold", requireAuth, requireKycVerified, (req, res) => {
  const userId = req.auth!.sub;
  const { subWalletId, grams } = giftGoldSchema.parse(req.body);

  const sub = familyWallets.get(subWalletId);
  if (!sub || sub.parentUserId !== userId) {
    throw new ApiError(403, "Unauthorized access to family sub-wallet");
  }

  const parentGoldBal = getBalance(userId, "GOLD");
  if (parentGoldBal.balance < grams) {
    throw new ApiError(400, "Insufficient gold balance to fund family gift");
  }

  // Deduct from parent
  adjustBalance(userId, "GOLD", -grams);

  // Credit member if user account exists
  const member = Array.from(db.users.values()).find((u) => u.email === sub.memberEmail);
  if (member) {
    adjustBalance(member.id, "GOLD", grams);
  }

  res.status(200).json({
    ok: true,
    subWalletId,
    gramsGifted: grams,
    memberCredited: Boolean(member),
  });
});
