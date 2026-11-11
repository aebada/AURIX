import { Router } from "express";
import { db } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { ApiError } from "../../middleware/error-handler.js";
import { kycAdapter, type KycWebhookPayload } from "../../adapters/kyc.adapter.js";

export const kycRouter = Router();

// Legacy / Demo Submit Route
kycRouter.post("/submit", requireAuth, (req, res) => {
  const user = db.users.get(req.auth!.sub);
  if (!user) throw new ApiError(404, "User not found");

  user.kycStatus = "pending";
  db.users.set(user.id, user);

  if (process.env.KYC_AUTO_APPROVE === "true") {
    setTimeout(() => {
      const current = db.users.get(user.id);
      if (current && current.kycStatus === "pending") {
        current.kycStatus = "verified";
        db.users.set(current.id, current);
      }
    }, 100);
  }

  res.status(202).json({ kycStatus: user.kycStatus });
});

// Production: Generate SDK Access Token for frontend verification widget (SumSub/Onfido)
kycRouter.post("/sdk-token", requireAuth, async (req, res) => {
  const user = db.users.get(req.auth!.sub);
  if (!user) throw new ApiError(404, "User not found");

  const session = await kycAdapter.generateSdkToken(user.id);
  res.json({ session });
});

// Production Signed Webhook Receiver (SumSub / Onfido callback)
kycRouter.post("/webhook", (req, res) => {
  const signature = req.headers["x-payload-digest"] as string || req.headers["x-kyc-signature"] as string;
  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);

  if (!kycAdapter.verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(401, "Invalid webhook HMAC signature");
  }

  const payload = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as KycWebhookPayload;
  const user = db.users.get(payload.externalUserId);
  if (!user) {
    throw new ApiError(404, `User ${payload.externalUserId} not found for KYC callback`);
  }

  if (payload.reviewResult?.reviewAnswer === "GREEN") {
    user.kycStatus = "verified";
  } else if (payload.reviewResult?.reviewAnswer === "RED") {
    user.kycStatus = "rejected";
  } else {
    user.kycStatus = "pending";
  }

  db.users.set(user.id, user);
  res.status(200).json({ ok: true, status: user.kycStatus });
});

kycRouter.get("/status", requireAuth, (req, res) => {
  const user = db.users.get(req.auth!.sub);
  if (!user) throw new ApiError(404, "User not found");
  res.json({ kycStatus: user.kycStatus });
});
