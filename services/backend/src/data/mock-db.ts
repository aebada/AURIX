// In-memory mock data store.
//
// AURIX never custodies assets directly (see docs/PRODUCT_PLAN.md section 5
// and docs/MOBILE_UX.md). In production, wallet balances here would be a
// reconciled *view* of partner systems (vaults, payment processors,
// brokers), not the source of truth. This mock store simulates that shape
// so the API surface is realistic, without any real provider integration.

import { hashPassword } from "../lib/password.js";
import {
  gramsToBpc,
  bpcToGrams,
  fiatToCents,
  centsToFiat,
} from "../db/ledger-service.js";

export type Asset = "GOLD" | "SILVER" | "FIAT";

// Ranked low to high — see middleware/require-role.ts. "user" is every
// regular customer (apps/website, apps/web) and has no admin-portal
// access at all; "support" is read-only ops access; "admin" can act on
// users/KYC/monitoring; "super_admin" can additionally change other
// users' roles.
export type Role = "user" | "support" | "admin" | "super_admin";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  createdAt: string;
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  role: Role;
  // Not collected at registration — the user is prompted for it afterward
  // from the dashboard, since it's not needed to create the account.
  taxId?: string;
}

export interface WalletBalance {
  userId: string;
  asset: Asset;
  // Smallest atomic unit: 0.0001g for GOLD/SILVER (1 BPC = 0.0001g, see docs/PRODUCT_PLAN.md
  // "Gold Tokenization Model"), minor units (cents) for FIAT.
  balance: number;
  balanceAtomic?: string;
}

export interface Transaction {
  id: string;
  type: "buy" | "sell" | "transfer" | "deposit" | "withdrawal";
  fromUserId?: string;
  toUserId?: string;
  asset: Asset;
  amount: number;
  fee: number;
  status: "pending" | "settled" | "failed" | "rejected";
  partnerReference?: string; // never a real provider ref in this mock
  createdAt: string;
  riskScore?: number;
  riskLevel?: "low" | "medium" | "high";
  riskReasons?: string[];
}

// ETF holdings/orders are tracked separately from the GOLD/SILVER/FIAT
// wallet ledger above rather than widening Transaction/Asset to an open
// set of tickers — an ETF buy still debits the FIAT balance via
// adjustBalance, but its own record lives here. See modules/etfs.
export interface EtfHolding {
  userId: string;
  ticker: string;
  units: number;
  // Cost basis in USD, running average across buys — used for unrealized
  // gain/loss on the portfolio view.
  avgCostUsd: number;
}

export interface EtfOrder {
  id: string;
  userId: string;
  ticker: string;
  side: "buy" | "sell";
  units: number;
  pricePerUnitUsd: number;
  fiatAmountUsd: number;
  feeUsd: number;
  status: "settled";
  createdAt: string;
}

export interface GovernanceProposal {
  id: string;
  title: string;
  description: string;
  affectsReserves: boolean;
  affectsCompliance: boolean;
  recommendationScore: number;
  recommendation: string;
  requiresHumanApproval: true;
  notes: string[];
  status: "open" | "approved" | "rejected";
  votedByUserId?: string;
  votedAt?: string;
  createdAt: string;
}

export interface Db {
  users: Map<string, User>;
  usersByEmail: Map<string, string>;
  balances: Map<string, WalletBalance>; // key: `${userId}:${asset}`
  transactions: Transaction[];
  etfHoldings: Map<string, EtfHolding>; // key: `${userId}:${ticker}`
  etfOrders: EtfOrder[];
  etfWatchlists: Map<string, Set<string>>; // key: userId -> tickers
  governanceProposals: GovernanceProposal[];
}

export const db: Db = {
  users: new Map(),
  usersByEmail: new Map(),
  balances: new Map(),
  transactions: [],
  etfHoldings: new Map(),
  etfOrders: [],
  etfWatchlists: new Map(),
  governanceProposals: [
    {
      id: "gov_001",
      title: "Rebalance vault reserves (10% to Zurich)",
      description: "Move 10% of physical bullion reserves from London to Zurich vault facility.",
      affectsReserves: true,
      affectsCompliance: false,
      recommendationScore: 0.72,
      recommendation: "Favorable, standard review",
      requiresHumanApproval: true,
      notes: [
        "Geographic diversification improves risk resilience",
        "AI recommendations never auto-execute — a human must approve this action.",
      ],
      status: "open",
      createdAt: new Date().toISOString(),
    },
    {
      id: "gov_002",
      title: "Introduce 0.15% fee discount for volume > 100g",
      description: "Incentivize high-volume bullion savings with tiered fee schedule.",
      affectsReserves: false,
      affectsCompliance: true,
      recommendationScore: 0.65,
      recommendation: "Needs additional scrutiny before a vote",
      requiresHumanApproval: true,
      notes: [
        "Requires compliance verification against revenue targets",
        "AI recommendations never auto-execute — a human must approve this action.",
      ],
      status: "open",
      createdAt: new Date().toISOString(),
    },
  ],
};

export function shouldSeedBootstrapAdmin(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "production") {
    return Boolean(env.BOOTSTRAP_ADMIN_PASSWORD);
  }
  return true;
}

export function seedBootstrapAdmin(env: NodeJS.ProcessEnv = process.env): void {
  if (!shouldSeedBootstrapAdmin(env)) {
    return;
  }

  const email = (env.BOOTSTRAP_ADMIN_EMAIL ?? "admin@aurix.com").toLowerCase();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD ?? "AurixAdmin!2026";

  db.users.set("usr_bootstrap_admin", {
    id: "usr_bootstrap_admin",
    email,
    passwordHash: hashPassword(password),
    fullName: "AURIX Super Admin",
    createdAt: new Date(0).toISOString(),
    kycStatus: "verified",
    role: "super_admin",
  });
  db.usersByEmail.set(email, "usr_bootstrap_admin");
}

// Initial seed
seedBootstrapAdmin();

export function etfHoldingKey(userId: string, ticker: string): string {
  return `${userId}:${ticker}`;
}

export function balanceKey(userId: string, asset: Asset): string {
  return `${userId}:${asset}`;
}

export function getBalance(userId: string, asset: Asset): WalletBalance {
  const key = balanceKey(userId, asset);
  const existing = db.balances.get(key);
  if (existing) {
    existing.balanceAtomic =
      asset === "FIAT"
        ? fiatToCents(existing.balance).toString()
        : gramsToBpc(existing.balance).toString();
    return existing;
  }
  const created: WalletBalance = {
    userId,
    asset,
    balance: 0,
    balanceAtomic: "0",
  };
  db.balances.set(key, created);
  return created;
}

export function adjustBalance(userId: string, asset: Asset, delta: number) {
  const bal = getBalance(userId, asset);
  if (asset === "FIAT") {
    const currentCents = fiatToCents(bal.balance);
    const deltaCents = fiatToCents(delta);
    const newCents = currentCents + deltaCents;
    bal.balance = centsToFiat(newCents);
    bal.balanceAtomic = newCents.toString();
  } else {
    const currentBpc = gramsToBpc(bal.balance);
    const deltaBpc = gramsToBpc(delta);
    const newBpc = currentBpc + deltaBpc;
    bal.balance = bpcToGrams(newBpc);
    bal.balanceAtomic = newBpc.toString();
  }
  db.balances.set(balanceKey(userId, asset), bal);
  return bal;
}

let idCounter = 1;
export function nextId(prefix: string): string {
  return `${prefix}_${(idCounter++).toString(36)}${Date.now().toString(36)}`;
}
