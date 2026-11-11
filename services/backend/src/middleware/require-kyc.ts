import type { NextFunction, Request, Response } from "express";
import { db } from "../data/mock-db.js";

/**
 * Enforces verified KYC status for value-moving financial operations
 * (gold/silver buy/sell, wallet transfers, ETF orders).
 * Set ENFORCE_KYC=false in environments where KYC gating should be bypassed.
 */
export function requireKycVerified(req: Request, res: Response, next: NextFunction) {
  if (process.env.ENFORCE_KYC === "false") {
    return next();
  }

  const userId = req.auth?.sub;
  if (!userId) {
    return res.status(401).json({ error: "Missing authentication" });
  }

  const user = db.users.get(userId);
  if (!user || user.kycStatus !== "verified") {
    return res.status(403).json({
      error: "KYC verification required before transacting",
      kycStatus: user?.kycStatus ?? "unverified",
    });
  }

  next();
}
