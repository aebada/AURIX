import { Router } from "express";
import { z } from "zod";
import { createPriceQuote } from "./quote-service.js";
import { getPriceProvider, mockPriceProvider } from "../../providers/price/index.js";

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

marketDataRouter.get("/prices", async (req, res, next) => {
  try {
    const ccy = String(req.query.currency ?? "USD").toUpperCase() === "EUR" ? "EUR" : "USD";
    const provider = getPriceProvider();
    let quotes;
    let used = provider.id;
    try {
      quotes = await provider.getQuotes(ccy);
    } catch {
      quotes = await mockPriceProvider.getQuotes(ccy);
      used = mockPriceProvider.id;
    }
    const gold = quotes.find((q) => q.metal === "gold");
    const silver = quotes.find((q) => q.metal === "silver");

    res.json({
      asOf: gold?.asOf ?? new Date().toISOString(),
      liveCustody: false,
      kind: gold?.kind ?? "practice_indicative",
      source: used,
      reference: "LBMA",
      quoteCurrency: ccy,
      prices: {
        goldUsdPerOunce: gold?.pricePerOunce ?? null,
        silverUsdPerOunce: silver?.pricePerOunce ?? null,
        goldUsdPerGram: gold?.pricePerGram ?? jitter(basePrices.GOLD_USD_PER_GRAM),
        silverUsdPerGram: silver?.pricePerGram ?? jitter(basePrices.SILVER_USD_PER_GRAM),
        btcUsd: jitter(basePrices.BTC_USD),
        eurUsd: jitter(basePrices.EUR_USD, 0.0005),
      },
      quotes,
    });
  } catch (err) {
    next(err);
  }
});

const quoteRequestSchema = z.object({
  asset: z.enum(["GOLD", "SILVER"]),
  side: z.enum(["buy", "sell"]),
  currency: z.enum(["EUR", "USD"]).default("EUR"),
});

marketDataRouter.post("/quotes", async (req, res, next) => {
  try {
    const { asset, side, currency } = quoteRequestSchema.parse(req.body);
    const quote = await createPriceQuote({ asset, side, currency });
    res.status(201).json({ quote });
  } catch (err) {
    next(err);
  }
});
