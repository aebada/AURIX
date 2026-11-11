import { Router } from "express";
import { db } from "../../data/mock-db.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { ApiError } from "../../middleware/error-handler.js";

export const statementsRouter = Router();

// Export monthly financial & bullion ledger statements in JSON or CSV
statementsRouter.get("/export", requireAuth, (req, res) => {
  const userId = req.auth!.sub;
  const format = (req.query.format as string) || "json";

  const userTransactions = db.transactions.filter(
    (t) => t.toUserId === userId || t.fromUserId === userId,
  );

  if (format === "csv") {
    const header = "id,type,asset,amount,fee,status,partnerReference,createdAt\n";
    const rows = userTransactions
      .map(
        (t) =>
          `"${t.id}","${t.type}","${t.asset}",${t.amount},${t.fee},"${t.status}","${t.partnerReference || ""}","${t.createdAt}"`,
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="aurix_statement_${Date.now()}.csv"`);
    return res.status(200).send(header + rows);
  }

  res.json({
    userId,
    generatedAt: new Date().toISOString(),
    transactionCount: userTransactions.length,
    transactions: userTransactions,
  });
});
