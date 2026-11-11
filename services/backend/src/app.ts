import express from "express";
import cors from "cors";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { kycRouter } from "./modules/kyc/kyc.routes.js";
import { walletRouter } from "./modules/wallet/wallet.routes.js";
import { marketDataRouter } from "./modules/market-data/market-data.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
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
import { ordersRouter } from "./modules/metal-orders/metal-orders.routes.js";
import { errorHandler } from "./middleware/error-handler.js";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "aurix-backend" });
  });

  app.use("/auth", authRouter);
  app.use("/users", usersRouter);
  app.use("/kyc", kycRouter);
  app.use("/wallet", walletRouter);
  app.use("/market-data", marketDataRouter);
  app.use("/payments", paymentsRouter);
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
  app.use("/orders", ordersRouter);

  app.use(errorHandler);

  return app;
}
