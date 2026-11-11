import { Router } from "express";
import { porService } from "./por-service.js";
import { vaultAdapter } from "../../adapters/vault.adapter.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { ApiError } from "../../middleware/error-handler.js";

export const reserveRouter = Router();

// Public: Get continuous Proof-of-Reserve solvency report & Merkle root
reserveRouter.get("/por", async (_req, res, next) => {
  try {
    const report = await porService.generatePoRReport();
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

// Public: Inspect individual vault bars & custodian provenance
reserveRouter.get("/bars", async (_req, res, next) => {
  try {
    const reserves = await vaultAdapter.getVaultReserves();
    res.json({ reserves });
  } catch (err) {
    next(err);
  }
});

// Public: Verify a physical bullion serial number
reserveRouter.get("/bars/:serial", async (req, res, next) => {
  try {
    const bar = await vaultAdapter.verifyBarSerial(req.params.serial);
    if (!bar) {
      return next(new ApiError(404, `Bullion bar with serial ${req.params.serial} not found in vault custody`));
    }
    res.json({ bar });
  } catch (err) {
    next(err);
  }
});

// Authenticated: User verifies their personal balance was included in the latest Merkle Tree
reserveRouter.get("/verify-balance", requireAuth, (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const proof = porService.generateUserProof(userId);
    res.json({ proof });
  } catch (err) {
    next(err);
  }
});
