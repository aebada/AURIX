import type { MetalOrder } from "@/lib/app/metal-account";
import { PRACTICE_PRICES, type PocketBalances, type Wallet } from "@/lib/app/types";

export type LiveMetalWallet = {
  goldGrams: number;
  silverGrams: number;
};

export type PositionRow = {
  id: string;
  label: string;
  metal: "gold" | "silver" | "fiat";
  amountLabel: string;
  costBasisEur: number;
  marketValueEur: number;
  pnlEur: number;
  pnlPct: number;
};

export type PortfolioSnapshot = {
  investedEur: number;
  marketValueEur: number;
  pnlEur: number;
  pnlPct: number;
  wins: number;
  losses: number;
  flat: number;
  positions: PositionRow[];
  recommendations: { title: string; body: string; href: string }[];
};

function walletMarket(b: PocketBalances, gPx: number, sPx: number) {
  return b.fiatEur + b.goldGrams * gPx + b.silverGrams * sPx;
}

/**
 * Portfolio from paid metal orders (cost vs spot) plus practice wallets.
 */
export function buildPortfolioSnapshot(input: {
  liveWallet: LiveMetalWallet | null;
  orders: MetalOrder[];
  wallets: Wallet[];
  goldPricePerGram?: number;
  silverPricePerGram?: number;
}): PortfolioSnapshot {
  const gPx = input.goldPricePerGram ?? PRACTICE_PRICES.goldEurPerGram;
  const sPx = input.silverPricePerGram ?? PRACTICE_PRICES.silverEurPerGram;

  const paid = input.orders.filter(
    (o) =>
      o.status === "paid" ||
      o.status === "allocated" ||
      o.status === "minted" ||
      o.minted,
  );

  let investedEur = 0;
  let marketFromOrders = 0;
  const positions: PositionRow[] = [];

  for (const o of paid) {
    const cost = o.fiatEur ?? (o as { fiatAmount?: number }).fiatAmount ?? 0;
    const px = o.metal === "silver" ? sPx : gPx;
    const mkt = (o.grams ?? 0) * px;
    investedEur += cost;
    marketFromOrders += mkt;
    const pnl = mkt - cost;
    positions.push({
      id: o.id,
      label: `Order ${o.id.slice(0, 12)}`,
      metal: o.metal === "silver" ? "silver" : "gold",
      amountLabel: `${(o.grams ?? 0).toFixed(4)} g`,
      costBasisEur: cost,
      marketValueEur: mkt,
      pnlEur: pnl,
      pnlPct: cost > 0 ? (pnl / cost) * 100 : 0,
    });
  }

  let liveExtra = 0;
  if (input.liveWallet) {
    const liveMkt =
      (input.liveWallet.goldGrams ?? 0) * gPx +
      (input.liveWallet.silverGrams ?? 0) * sPx;
    if (liveMkt > marketFromOrders) liveExtra = liveMkt - marketFromOrders;
  }

  let practiceMkt = 0;
  for (const w of input.wallets) {
    const mkt = walletMarket(w.balances, gPx, sPx);
    if (mkt <= 0) continue;
    practiceMkt += mkt;
    positions.push({
      id: w.id,
      label: `${w.name} (practice)`,
      metal: "fiat",
      amountLabel: `≈ €${mkt.toFixed(0)}`,
      costBasisEur: mkt,
      marketValueEur: mkt,
      pnlEur: 0,
      pnlPct: 0,
    });
  }

  const marketValueEur = marketFromOrders + liveExtra;
  const pnlEur = marketValueEur - investedEur;
  const pnlPct = investedEur > 0 ? (pnlEur / investedEur) * 100 : 0;
  const wins = positions.filter((p) => p.pnlEur > 0.01).length;
  const losses = positions.filter((p) => p.pnlEur < -0.01).length;
  const flat = positions.filter((p) => Math.abs(p.pnlEur) <= 0.01).length;

  const recommendations: PortfolioSnapshot["recommendations"] = [];
  if (paid.length === 0) {
    recommendations.push({
      title: "Place your first gold order",
      body: "Buy a small amount at the live quote — the dashboard will track amount, win, and lose vs spot.",
      href: "/app/trade/",
    });
  } else if (pnlEur < -1) {
    recommendations.push({
      title: "Stay measured on dips",
      body: "Spot moves daily. A monthly kids coin plan averages entries instead of one-shot timing.",
      href: "/app/family/",
    });
  } else if (pnlEur > 1) {
    recommendations.push({
      title: "You’re marked ahead — build the habit",
      body: "Consider locking a monthly kids subscription or gifting a Revolution Voucher.",
      href: "/kids-invest/",
    });
  }
  recommendations.push({
    title: "Record stocks, ETFs, startups",
    body: "Phase 5 invest is recorded only — fees on review, risk ack for startups, no live broker yet.",
    href: "/app/invest/",
  });
  recommendations.push({
    title: "Revolution Vouchers",
    body: "Buy for yourself or as a gift — spend at restaurants, cafés, shops, and partners.",
    href: "/app/vouchers/",
  });
  recommendations.push({
    title: "Kids invest — collect later",
    body: "Subscribe a monthly BPC amount for a child. Coins accumulate locked until you collect.",
    href: "/app/family/",
  });
  if (practiceMkt > 0) {
    recommendations.push({
      title: "Practice wallets are separate",
      body: "Demo balances don’t move live P&L. Real win/lose comes from paid metal orders.",
      href: "/app/accounts/",
    });
  }

  return {
    investedEur,
    marketValueEur,
    pnlEur,
    pnlPct,
    wins,
    losses,
    flat,
    positions,
    recommendations,
  };
}
