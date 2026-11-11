import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireKycVerified } from "../../middleware/require-kyc.js";
import { ApiError } from "../../middleware/error-handler.js";

export const partnerKeysRouter = Router();

export interface PartnerApiKey {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[]; // e.g. ["read:quotes", "write:transfers"]
  createdAt: string;
}

const apiKeysStore = new Map<string, PartnerApiKey>();

const generateKeySchema = z.object({
  name: z.string().min(2),
  scopes: z.array(z.string()).default(["read:quotes", "write:transfers"]),
});

partnerKeysRouter.post("/create", requireAuth, requireKycVerified, (req, res) => {
  const userId = req.auth!.sub;
  const parsed = generateKeySchema.parse(req.body);

  const rawKey = `ax_live_${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 12);
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const apiKey: PartnerApiKey = {
    id: `key_${Date.now().toString(36)}`,
    userId,
    name: parsed.name,
    keyPrefix: `${keyPrefix}...`,
    keyHash,
    scopes: parsed.scopes,
    createdAt: new Date().toISOString(),
  };

  apiKeysStore.set(apiKey.id, apiKey);

  res.status(201).json({
    apiKey: {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      scopes: apiKey.scopes,
      createdAt: apiKey.createdAt,
    },
    secretKey: rawKey, // Revealed only once upon creation
  });
});

partnerKeysRouter.get("/list", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const keys = Array.from(apiKeysStore.values())
    .filter((k) => k.userId === userId)
    .map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      scopes: k.scopes,
      createdAt: k.createdAt,
    }));

  res.json({ keys });
});

partnerKeysRouter.delete("/:id", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const key = apiKeysStore.get(req.params.id);

  if (!key || key.userId !== userId) {
    throw new ApiError(404, "API key not found");
  }

  apiKeysStore.delete(req.params.id);
  res.status(200).json({ ok: true, deletedKeyId: req.params.id });
});
