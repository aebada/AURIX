import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { kycRouter } from "./modules/kyc/kyc.routes.js";
import { walletRouter } from "./modules/wallet/wallet.routes.js";
import { marketDataRouter } from "./modules/market-data/market-data.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { ordersRouter } from "./modules/metal-orders/metal-orders.routes.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { etfsRouter } from "./modules/etfs/etfs.routes.js";
import { inquiriesRouter } from "./modules/inquiries/inquiries.routes.js";
import { insightsRouter } from "./modules/insights/insights.routes.js";
import { gaasRouter, adminGaasRouter } from "./modules/gaas/gaas.routes.js";
import { reserveRouter } from "./modules/reserve/reserve.routes.js";
import { businessRouter } from "./modules/business/business.routes.js";
import { familyRouter } from "./modules/family/family.routes.js";
import { vouchersRouter } from "./modules/vouchers/vouchers.routes.js";
import { loansRouter } from "./modules/loans/loans.routes.js";
import { snblRouter } from "./modules/snbl/snbl.routes.js";
import { statementsRouter } from "./modules/statements/statements.routes.js";
import { partnerKeysRouter } from "./modules/partner-keys/partner-keys.routes.js";
import { publicRouter } from "./modules/public/public.routes.js";
import { errorHandler } from "./middleware/error-handler.js";

function getAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = env.CORS_ORIGINS?.split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (configured && configured.length > 0) {
    return configured;
  }
  if (env.NODE_ENV === "production") {
    return [];
  }
  return ["http://localhost:3000", "http://localhost:3001", "http://localhost:8081"];
}

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );

  const isTest = process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
  const globalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
  });
  const paymentLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
  });

  app.use(globalLimiter);
  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    }),
  );

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "aurix-backend" });
  });

  app.use("/public", publicRouter);
  app.use("/auth", authLimiter, authRouter);
  app.use("/users", usersRouter);
  app.use("/kyc", kycRouter);
  app.use("/wallet", walletRouter);
  app.use("/market-data", marketDataRouter);
  app.use("/payments", paymentLimiter, paymentsRouter);
  app.use("/notifications", notificationsRouter);
  app.use("/admin", adminRouter);
  app.use("/chat", chatRouter);
  app.use("/etfs", etfsRouter);
  app.use("/inquiries", inquiriesRouter);
  app.use("/insights", insightsRouter);
  app.use("/gaas", gaasRouter);
  app.use("/admin/gaas", adminGaasRouter);
  app.use("/reserve", reserveRouter);
  app.use("/business", businessRouter);
  app.use("/family", familyRouter);
  app.use("/vouchers", vouchersRouter);
  app.use("/loans", loansRouter);
  app.use("/snbl", snblRouter);
  app.use("/statements", statementsRouter);
  app.use("/partner-keys", partnerKeysRouter);
  app.use("/orders", paymentLimiter, ordersRouter);

  app.use(errorHandler);

  return app;
}
