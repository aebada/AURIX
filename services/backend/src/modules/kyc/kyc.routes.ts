import crypto from "node:crypto";
import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { ApiError } from "../../middleware/error-handler.js";
import { kycAdapter, type KycWebhookPayload } from "../../adapters/kyc.adapter.js";
import { getDbClient } from "../../db/client.js";
import { adminAuditLogsTable, kycEventsTable } from "../../db/schema.js";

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
kycRouter.post("/sdk-token", requireAuth, async (req, res, next) => {
  try {
    const user = db.users.get(req.auth!.sub);
    if (!user) throw new ApiError(404, "User not found");

    const session = await kycAdapter.generateSdkToken(user.id);
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

// Production Signed Webhook Receiver (SumSub / Onfido callback) with PostgreSQL replay protection
kycRouter.post("/webhook", async (req, res, next) => {
  try {
    const signature =
      (req.headers["x-payload-digest"] as string) ||
      (req.headers["x-kyc-signature"] as string);
    const rawBody =
      (req as typeof req & { rawBody?: string }).rawBody ??
      (typeof req.body === "string" ? req.body : JSON.stringify(req.body));

    if (!kycAdapter.verifyWebhookSignature(rawBody, signature)) {
      throw new ApiError(401, "Invalid webhook HMAC signature");
    }

    const digest = crypto.createHash("sha256").update(rawBody).digest("hex");
    const dbClient = await getDbClient();
    const seen = await dbClient
      .select()
      .from(kycEventsTable)
      .where(eq(kycEventsTable.digest, digest));
    if (seen && seen.length > 0) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    const payload = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as KycWebhookPayload;
    const user = db.users.get(payload.externalUserId);
    if (!user) {
      throw new ApiError(404, `User ${payload.externalUserId} not found for KYC callback`);
    }

    const previousStatus = user.kycStatus;
    const reviewAnswer = payload.reviewResult?.reviewAnswer ?? "PENDING";
    if (reviewAnswer === "GREEN") {
      user.kycStatus = "verified";
    } else if (reviewAnswer === "RED") {
      user.kycStatus = "rejected";
    } else {
      user.kycStatus = "pending";
    }

    db.users.set(user.id, user);

    await dbClient.insert(kycEventsTable).values({
      digest,
      applicantId: payload.applicantId || "unknown",
      externalUserId: payload.externalUserId,
      reviewAnswer,
    });

    await dbClient.insert(adminAuditLogsTable).values({
      id: nextId("aud"),
      actorId: "system_kyc_webhook",
      action: "kyc_status_updated",
      targetType: "user",
      targetId: user.id,
      previousValue: previousStatus,
      newValue: user.kycStatus,
    });

    res.status(200).json({ ok: true, status: user.kycStatus });
  } catch (err) {
    next(err);
  }
});

kycRouter.get("/status", requireAuth, (req, res) => {
  const user = db.users.get(req.auth!.sub);
  if (!user) throw new ApiError(404, "User not found");
  res.json({ kycStatus: user.kycStatus });
});
