import { Router } from "express";
import { z } from "zod";
import {
  createPriceQuote,
  getServerSpotPriceUsdPerGram,
} from "./quote-service.js";

export const marketDataRouter = Router();

const basePrices = {
  GOLD_USD_PER_GRAM: 87.42,
  SILVER_USD_PER_GRAM: 1.03,
  BTC_USD: 68_450,
  EUR_USD: 1.08,
};

function jitter(value: number, pct = 0.002) {
  const delta = value * pct * (Math.random() * 2 - 1);
  return Number((value + delta).toFixed(4));
}

marketDataRouter.get("/prices", (_req, res) => {
  res.json({
    asOf: new Date().toISOString(),
    prices: {
      goldUsdPerGram: jitter(basePrices.GOLD_USD_PER_GRAM),
      silverUsdPerGram: jitter(basePrices.SILVER_USD_PER_GRAM),
      btcUsd: jitter(basePrices.BTC_USD),
      eurUsd: jitter(basePrices.EUR_USD, 0.0005),
    },
  });
});

const quoteRequestSchema = z.object({
  asset: z.enum(["GOLD", "SILVER"]),
  side: z.enum(["buy", "sell"]),
});

marketDataRouter.post("/quotes", (req, res) => {
  const { asset, side } = quoteRequestSchema.parse(req.body);
  const quote = createPriceQuote({ asset, side });
  res.status(201).json({ quote });
});
