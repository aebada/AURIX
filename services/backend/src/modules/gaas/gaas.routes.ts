import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { gaasDb, type GaaSTransfer, type PartnerApplication } from "../../data/gaas-seed.js";
import { nextId } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { ApiError } from "../../middleware/error-handler.js";

export const gaasRouter = Router();
export const adminGaasRouter = Router();

// Public: GET /gaas/locations
gaasRouter.get("/locations", (req, res) => {
  const country = typeof req.query.country === "string" ? req.query.country.toUpperCase() : undefined;
  const city = typeof req.query.city === "string" ? req.query.city.toLowerCase() : undefined;
  const q = typeof req.query.q === "string" ? req.query.q.toLowerCase() : undefined;

  let results = gaasDb.locations;
  if (country) {
    results = results.filter((loc) => loc.country.toUpperCase() === country);
  }
  if (city) {
    results = results.filter((loc) => loc.city.toLowerCase().includes(city));
  }
  if (q) {
    results = results.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.address.toLowerCase().includes(q) ||
        loc.city.toLowerCase().includes(q),
    );
  }

  res.json({ locations: results });
});

const applicationSchema = z.object({
  businessName: z.string().min(1),
  registrationNumber: z.string().min(1),
  country: z.string().min(2),
  city: z.string().min(1),
  businessType: z.string().min(1),
  contactName: z.string().min(1),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
});

// Public: POST /gaas/applications
gaasRouter.post("/applications", (req, res, next) => {
  try {
    const data = applicationSchema.parse(req.body);
    const application: PartnerApplication = {
      id: nextId("app"),
      ...data,
      status: "submitted",
      createdAt: new Date().toISOString(),
    };
    gaasDb.applications.push(application);
    res.status(201).json({ application });
  } catch (err) {
    next(err);
  }
});

const transferSchema = z.object({
  metal: z.enum(["gold", "silver"]).default("gold"),
  grams: z.number().positive(),
  fulfillment: z.enum(["counter_pickup", "delivery", "pickup"]).default("counter_pickup"),
  originCountry: z.string().min(2),
  destinationCountry: z.string().min(2),
  locationId: z.string().min(1),
  recipientName: z.string().min(1),
  recipientPhone: z.string().min(6),
  recipientEmail: z.string().email().optional(),
  recipientIdType: z.string().optional(),
  relationship: z.string().optional(),
  purpose: z.string().optional(),
  sourceOfFunds: z.string().optional(),
  senderName: z.string().optional(),
  senderEmail: z.string().email().optional(),
});

// Public/User: POST /gaas/transfers
gaasRouter.post("/transfers", (req, res, next) => {
  try {
    const data = transferSchema.parse(req.body);
    const location = gaasDb.locations.find((l) => l.id === data.locationId);

    const isAmlReview = data.grams >= gaasDb.corridorSettings.complianceReviewThresholdGrams;
    const partA = randomBytes(2).toString("hex").toUpperCase();
    const partB = randomBytes(2).toString("hex").toUpperCase();
    const redemptionCode = `AUR-${partA}-${partB}`;
    const redemptionPin = Math.floor(100000 + Math.random() * 900000).toString();

    // Mock spot price $87.42/g
    const metalCost = Number((data.grams * 87.42).toFixed(2));
    const corridorKey = `${data.originCountry.toUpperCase()}-${data.destinationCountry.toUpperCase()}`;
    const corridorCfg = gaasDb.corridorSettings.corridors[corridorKey] ?? {
      customerFeePct: 0.019,
      partnerFlatEur: 2.5,
    };
    const serviceFee = Number((metalCost * corridorCfg.customerFeePct).toFixed(2));
    const partnerFee = corridorCfg.partnerFlatEur;
    const total = Number((metalCost + serviceFee + partnerFee).toFixed(2));

    const transfer: GaaSTransfer = {
      id: nextId("trf"),
      ...data,
      locationName: location?.name ?? "Partner Vault Counter",
      complianceStatus: isAmlReview ? "manual_review" : "cleared",
      redemptionCode,
      redemptionPin,
      status: "ready",
      feeBreakdown: {
        metalCost,
        serviceFee,
        partnerFee,
        total,
        currency: "USD",
      },
      createdAt: new Date().toISOString(),
    };

    gaasDb.transfers.push(transfer);
    res.status(201).json({ transfer });
  } catch (err) {
    next(err);
  }
});

// Public: GET /gaas/transfers/track/:code
gaasRouter.get("/transfers/track/:code", (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const transfer = gaasDb.transfers.find((t) => t.redemptionCode.toUpperCase() === code);
  if (!transfer) {
    throw new ApiError(404, "Transfer not found");
  }

  res.json({
    transfer: {
      id: transfer.id,
      metal: transfer.metal,
      grams: transfer.grams,
      fulfillment: transfer.fulfillment,
      originCountry: transfer.originCountry,
      destinationCountry: transfer.destinationCountry,
      locationName: transfer.locationName,
      recipientName: transfer.recipientName,
      complianceStatus: transfer.complianceStatus,
      status: transfer.status,
      createdAt: transfer.createdAt,
    },
  });
});

const redeemSchema = z.object({
  redemptionCode: z.string().min(1),
  redemptionPin: z.string().min(4),
  partnerLocationId: z.string().min(1),
  govIdVerified: z.boolean(),
});

// Partner Counter: POST /gaas/transfers/redeem
gaasRouter.post("/transfers/redeem", (req, res, next) => {
  try {
    const { redemptionCode, redemptionPin, govIdVerified } = redeemSchema.parse(req.body);
    const transfer = gaasDb.transfers.find(
      (t) => t.redemptionCode.toUpperCase() === redemptionCode.trim().toUpperCase(),
    );

    if (!transfer) throw new ApiError(404, "Redemption code not found");
    if (transfer.redemptionPin !== redemptionPin.trim()) {
      throw new ApiError(401, "Invalid redemption PIN");
    }
    if (!govIdVerified) {
      throw new ApiError(400, "Government ID verification is required for redemption");
    }
    if (transfer.complianceStatus !== "cleared") {
      throw new ApiError(
        403,
        `Transfer is on ${transfer.complianceStatus} compliance hold and cannot be redeemed`,
      );
    }
    if (transfer.status === "completed") {
      throw new ApiError(400, "Transfer has already been redeemed");
    }

    transfer.status = "completed";
    transfer.completedAt = new Date().toISOString();

    res.json({
      transfer,
      message: "Redemption fulfilled successfully. Physical bullion released to recipient.",
    });
  } catch (err) {
    next(err);
  }
});

// --- Admin GaaS Endpoints ---

adminGaasRouter.get("/transfers", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ transfers: gaasDb.transfers });
});

const complianceDecisionSchema = z.object({
  decision: z.enum(["cleared", "rejected"]),
});

adminGaasRouter.post(
  "/transfers/:id/compliance",
  requireAuth,
  requireRole("admin"),
  (req, res, next) => {
    try {
      const { decision } = complianceDecisionSchema.parse(req.body);
      const transfer = gaasDb.transfers.find((t) => t.id === req.params.id);
      if (!transfer) throw new ApiError(404, "Transfer not found");

      transfer.complianceStatus = decision;
      if (decision === "rejected") {
        transfer.status = "cancelled";
      }

      res.json({ transfer });
    } catch (err) {
      next(err);
    }
  },
);

const applicationDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

adminGaasRouter.post(
  "/applications/:id/decision",
  requireAuth,
  requireRole("admin"),
  (req, res, next) => {
    try {
      const { decision } = applicationDecisionSchema.parse(req.body);
      const app = gaasDb.applications.find((a) => a.id === req.params.id);
      if (!app) throw new ApiError(404, "Application not found");

      app.status = decision;
      res.json({ application: app });
    } catch (err) {
      next(err);
    }
  },
);

adminGaasRouter.get("/settings", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ settings: gaasDb.corridorSettings });
});
