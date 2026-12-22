import { Router } from "express";
import { z } from "zod";
import { db, adjustBalance, nextId, appendAuditLog } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { ApiError } from "../../middleware/error-handler.js";
import { evaluateGovernanceProposal } from "../../lib/ai-service-client.js";
import { metalOrdersRouter } from "../metal-orders/metal-orders.routes.js";
import { ASSIGNABLE_ROLES, ROLE_LABELS, STAFF_ROLES, SUPER_ADMIN_EMAIL } from "../../lib/rbac.js";

export const adminRouter = Router();

// RBAC: "support" is read-only (can view users/transactions/KYC queue but
// not act on them), "admin" can also make KYC decisions, "super_admin" can
// additionally change other users' roles (see /users/:userId/role below).
adminRouter.get("/rbac", requireAuth, requireRole("support"), (_req, res) => {
  res.json({
    founderEmail: SUPER_ADMIN_EMAIL,
    staffRoles: STAFF_ROLES,
    assignableRoles: ASSIGNABLE_ROLES,
    labels: ROLE_LABELS,
  });
});

adminRouter.get("/users", requireAuth, requireRole("support"), (_req, res) => {
  const users = Array.from(db.users.values()).map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    kycStatus: u.kycStatus,
    role: u.role,
    createdAt: u.createdAt,
  }));
  res.json({ users });
});

adminRouter.get("/transactions", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ transactions: db.transactions });
});

adminRouter.get("/kyc-queue", requireAuth, requireRole("support"), (_req, res) => {
  const pending = Array.from(db.users.values())
    .filter((u) => u.kycStatus === "pending")
    .map((u) => ({ id: u.id, email: u.email, fullName: u.fullName }));
  res.json({ pending });
});

const kycDecisionSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
});

adminRouter.post("/kyc/:userId/decision", requireAuth, requireRole("admin"), (req, res, next) => {
  try {
    const { decision } = kycDecisionSchema.parse(req.body);
    const user = db.users.get(req.params.userId);
    if (!user) throw new ApiError(404, "User not found");

    const previous = user.kycStatus;
    user.kycStatus = decision;
    db.users.set(user.id, user);
    appendAuditLog({
      actorId: req.auth?.sub,
      action: "kyc.decision",
      targetType: "user",
      targetId: user.id,
      previousValue: previous,
      newValue: decision,
    });
    res.json({ id: user.id, kycStatus: user.kycStatus });
  } catch (err) {
    next(err);
  }
});

const roleSchema = z.object({
  role: z.enum([
    "super_admin",
    "operations_manager",
    "sales_partnerships",
    "finance",
    "marketing",
    "compliance_officer",
    "support",
    "admin",
    "user",
    "partner",
    "investor",
    "employer",
  ]),
});

adminRouter.post(
  "/users/:userId/role",
  requireAuth,
  requireRole("super_admin"),
  (req, res, next) => {
    try {
      const { role } = roleSchema.parse(req.body);
      const user = db.users.get(req.params.userId);
      if (!user) throw new ApiError(404, "User not found");
      if (user.email.toLowerCase() === SUPER_ADMIN_EMAIL && role !== "super_admin") {
        throw new ApiError(403, "Founder account must remain SUPER_ADMIN");
      }

      const previous = user.role;
      user.role = role;
      db.users.set(user.id, user);
      appendAuditLog({
        actorId: req.auth?.sub,
        action: "user.role",
        targetType: "user",
        targetId: user.id,
        previousValue: previous,
        newValue: role,
      });
      res.json({ id: user.id, role: user.role });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/monitoring", requireAuth, requireRole("support"), (_req, res) => {
  const flaggedTransactions = db.transactions.filter(
    (t) => (t.riskScore ?? 0) >= 0.7 || t.riskLevel === "high" || t.status === "pending",
  );
  res.json({
    flaggedTransactions,
    summary: {
      flaggedCount: flaggedTransactions.length,
      reserveStatus: "100% physically backed",
      totalAuditedGrams: 15420.5,
    },
  });
});

const txnDecisionSchema = z.object({ decision: z.enum(["approve", "reject"]) });

adminRouter.post("/transactions/:id/decision", requireAuth, requireRole("admin"), (req, res, next) => {
  try {
    const { decision } = txnDecisionSchema.parse(req.body);
    const txn = db.transactions.find((t) => t.id === req.params.id);
    if (!txn) throw new ApiError(404, "Transaction not found");
    if (txn.status !== "pending") throw new ApiError(400, `Transaction is already ${txn.status}`);

    if (decision === "approve") {
      if (txn.toUserId) {
        adjustBalance(txn.toUserId, txn.asset, txn.amount);
      }
      txn.status = "settled";
    } else {
      if (txn.fromUserId) {
        adjustBalance(txn.fromUserId, txn.asset, txn.amount);
      }
      txn.status = "rejected";
    }

    res.json({ transaction: txn });
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/governance/proposals", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ proposals: db.governanceProposals });
});

const proposalSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  affectsReserves: z.boolean().default(false),
  affectsCompliance: z.boolean().default(false),
});

adminRouter.post("/governance/proposals", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const data = proposalSchema.parse(req.body);
    const evaluation = await evaluateGovernanceProposal(data);

    const proposal = {
      id: nextId("gov"),
      title: data.title,
      description: data.description,
      affectsReserves: data.affectsReserves,
      affectsCompliance: data.affectsCompliance,
      recommendationScore: evaluation.recommendationScore,
      recommendation: evaluation.recommendation,
      requiresHumanApproval: true as const,
      notes: evaluation.notes,
      status: "open" as const,
      createdAt: new Date().toISOString(),
    };

    db.governanceProposals.push(proposal);
    res.status(201).json({ proposal });
  } catch (err) {
    next(err);
  }
});

const voteSchema = z.object({ decision: z.enum(["approved", "rejected"]) });

adminRouter.post("/governance/proposals/:id/vote", requireAuth, requireRole("admin"), (req, res, next) => {
  try {
    const { decision } = voteSchema.parse(req.body);
    const proposal = db.governanceProposals.find((p) => p.id === req.params.id);
    if (!proposal) throw new ApiError(404, "Proposal not found");
    if (proposal.status !== "open") throw new ApiError(400, `Proposal is already ${proposal.status}`);

    proposal.status = decision;
    proposal.votedByUserId = req.auth!.sub;
    proposal.votedAt = new Date().toISOString();

    res.json({ proposal });
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/settings", requireAuth, requireRole("support"), (_req, res) => {
  res.json({
    flags: db.featureFlags,
    liveCustody: false,
    liveVault: false,
    liveMint: false,
    reserveLive: db.featureFlags.RESERVE_LIVE,
  });
});

adminRouter.get("/waitlist", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ entries: db.waitlist });
});

adminRouter.get("/payroll-employers", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ employers: db.payrollEmployers });
});

const payrollKybSchema = z.object({
  kybStatus: z.enum(["pending", "approved", "rejected"]),
  notes: z.string().max(5000).optional(),
});

adminRouter.patch(
  "/payroll-employers/:id",
  requireAuth,
  requireRole("admin"),
  (req, res, next) => {
    try {
      const body = payrollKybSchema.parse(req.body);
      const employer = db.payrollEmployers.find((e) => e.id === req.params.id);
      if (!employer) throw new ApiError(404, "Employer application not found");
      const previous = employer.kybStatus;
      employer.kybStatus = body.kybStatus;
      if (body.notes !== undefined) employer.notes = body.notes;
      employer.updatedAt = new Date().toISOString();
      appendAuditLog({
        actorId: req.auth?.sub,
        action: "payroll_employer.kyb",
        targetType: "PayrollEmployerApplication",
        targetId: employer.id,
        previousValue: previous,
        newValue: body.kybStatus,
      });
      res.json({ employer });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/investors", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ inquiries: db.investorInquiries });
});

const investorStatusSchema = z.object({
  status: z.enum(["new", "contacted", "in_diligence", "closed"]),
  notes: z.string().max(5000).optional(),
});

adminRouter.patch(
  "/investors/:id",
  requireAuth,
  requireRole("support"),
  (req, res, next) => {
    try {
      const body = investorStatusSchema.parse(req.body);
      const inquiry = db.investorInquiries.find((i) => i.id === req.params.id);
      if (!inquiry) throw new ApiError(404, "Inquiry not found");
      const previous = inquiry.status;
      inquiry.status = body.status;
      if (body.notes !== undefined) inquiry.notes = body.notes;
      inquiry.updatedAt = new Date().toISOString();
      appendAuditLog({
        actorId: req.auth?.sub,
        action: "investor.status",
        targetType: "InvestorInquiry",
        targetId: inquiry.id,
        previousValue: previous,
        newValue: body.status,
      });
      res.json({ inquiry });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/feature-flags", requireAuth, requireRole("support"), (_req, res) => {
  res.json({ flags: db.featureFlags });
});

const flagsSchema = z.object({
  RESERVE_LIVE: z.boolean().optional(),
  MAINTENANCE_MODE: z.boolean().optional(),
  CROSS_BORDER_LIVE: z.record(z.boolean()).optional(),
  PAYROLL_BENEFIT_LIVE: z
    .object({ DE: z.boolean().optional(), AT: z.boolean().optional() })
    .optional(),
});

adminRouter.put(
  "/feature-flags",
  requireAuth,
  requireRole("super_admin"),
  (req, res, next) => {
    try {
      const body = flagsSchema.parse(req.body);
      const previous = JSON.stringify(db.featureFlags);
      if (body.RESERVE_LIVE !== undefined) {
        // Hard gate: refuse flipping live until founder + counsel certify.
        if (body.RESERVE_LIVE === true && process.env.ALLOW_RESERVE_LIVE_FLIP !== "1") {
          throw new ApiError(
            403,
            "RESERVE_LIVE cannot be enabled without ALLOW_RESERVE_LIVE_FLIP=1 and signed London custody",
          );
        }
        db.featureFlags.RESERVE_LIVE = body.RESERVE_LIVE;
      }
      if (body.MAINTENANCE_MODE !== undefined) {
        db.featureFlags.MAINTENANCE_MODE = body.MAINTENANCE_MODE;
      }
      if (body.CROSS_BORDER_LIVE) {
        db.featureFlags.CROSS_BORDER_LIVE = {
          ...db.featureFlags.CROSS_BORDER_LIVE,
          ...body.CROSS_BORDER_LIVE,
        };
      }
      if (body.PAYROLL_BENEFIT_LIVE) {
        db.featureFlags.PAYROLL_BENEFIT_LIVE = {
          ...db.featureFlags.PAYROLL_BENEFIT_LIVE,
          ...body.PAYROLL_BENEFIT_LIVE,
        };
      }
      appendAuditLog({
        actorId: req.auth?.sub,
        action: "feature_flags.update",
        targetType: "FeatureFlag",
        previousValue: previous,
        newValue: JSON.stringify(db.featureFlags),
      });
      res.json({ flags: db.featureFlags });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/audit-logs", requireAuth, requireRole("admin"), (_req, res) => {
  res.json({ logs: db.adminAuditLogs.slice(0, 200) });
});

adminRouter.use("/metal-orders", metalOrdersRouter);
