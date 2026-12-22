/** Multi-wallet product model (Revolut-inspired) for the static /app shell. */

export type WalletKind = "personal" | "business" | "kids" | "savings";

export type BusinessRole = "owner" | "admin" | "finance" | "member" | "viewer";

export type Metal = "gold" | "silver";

export type TxnKind =
  | "buy"
  | "sell"
  | "transfer"
  | "deposit"
  | "voucher"
  | "approve"
  | "invite"
  | "payroll"
  | "kids_invest"
  | "kredit";

export interface PocketBalances {
  /** Fiat pocket (practice EUR). */
  fiatEur: number;
  goldGrams: number;
  silverGrams: number;
}

/** How an employer splits a salary into fiat + metals (percentages, sum = 100). */
export interface SalaryMetalSplit {
  fiatPct: number;
  goldPct: number;
  silverPct: number;
}

export interface Wallet {
  id: string;
  kind: WalletKind;
  name: string;
  /** ISO currency label for display (practice uses EUR). */
  currency: "EUR" | "USD";
  balances: PocketBalances;
  /** Parent wallet id for kids / nested savings. */
  parentId?: string;
  /** Monthly spend limit (kids) in EUR. */
  monthlyLimitEur?: number;
  /** Spent this calendar month (kids). */
  spentThisMonthEur?: number;
  /** Pending spend requests awaiting parent approval. */
  pendingApprovals?: PendingSpend[];
  /** Business-only metadata. */
  business?: {
    companyName: string;
    role: BusinessRole;
    members: TeamMember[];
    invites: TeamInvite[];
  };
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: BusinessRole;
  /** Optional recurring gross salary in practice EUR. */
  salaryEur?: number;
  /** Default metal / fiat split for payroll (employer-configured). */
  salarySplit?: SalaryMetalSplit;
}

export interface TeamInvite {
  id: string;
  email: string;
  role: BusinessRole;
  status: "pending" | "accepted" | "revoked";
  createdAt: string;
}

export interface PendingSpend {
  id: string;
  amountEur: number;
  label: string;
  createdAt: string;
  status: "pending" | "approved" | "denied";
}

export interface AppTxn {
  id: string;
  walletId: string;
  kind: TxnKind;
  label: string;
  amountLabel: string;
  createdAt: string;
}

export type VoucherStatus = "active" | "redeemed" | "gifted";

/** Who the Revolution Voucher is for. */
export type VoucherAudience = "employee" | "individual" | "business";

/** Where it can be spent at partner merchants. */
export type VoucherSpendAt =
  | "any_partner"
  | "restaurant"
  | "cafe"
  | "supermarket"
  | "online";

/** EUR cash value or AURIX gold coins (BPC). */
export type VoucherUnit = "eur" | "gold_bpc";

export interface Voucher {
  id: string;
  code: string;
  /** Fiat face value when unit is eur; otherwise EUR equivalent at create time. */
  amountEur: number;
  /** BPC count when unit is gold_bpc. */
  amountBpc?: number;
  unit: VoucherUnit;
  audience: VoucherAudience;
  spendAt: VoucherSpendAt;
  status: VoucherStatus;
  /** Wallet that created / funded it. */
  fromWalletId: string;
  /** Optional gift recipient label. */
  giftTo?: string;
  redeemedIntoWalletId?: string;
  createdAt: string;
  note?: string;
}

/** Parent monthly buy of AURIX coins for a child — locked until collect. */
export type KidsCoinPlanStatus = "active" | "paused" | "cancelled";

export interface KidsCoinPlan {
  id: string;
  childWalletId: string;
  /** Coins bought each month (1 BPC = 0.0001 g gold). */
  monthlyBpc: number;
  status: KidsCoinPlanStatus;
  /** Coins waiting to be collected into the kids wallet. */
  accumulatedBpc: number;
  /** Lifetime collected into the kids gold pocket. */
  collectedBpc: number;
  createdAt: string;
  lastContributionAt?: string;
  nextContributionAt: string;
  note?: string;
}

/** Gold- or silver-backed credit line — metal locked as collateral. */
export type KreditStatus = "open" | "repaid" | "liquidated";

export type KreditSpendAt =
  | "liquidity"
  | "any_partner"
  | "transfer"
  | "business";

/**
 * How a shop / merchant joins the Kredit rail:
 * - provider — underwrites / funds metal-backed credit lines
 * - acceptor — accepts Kredit spend at the till
 * - both — does both
 */
export type KreditPartnerRole = "provider" | "acceptor" | "both";

export type KreditPartnerCategory =
  | "shop"
  | "restaurant"
  | "merchant"
  | "jeweler"
  | "cafe"
  | "other";

export interface KreditPartner {
  id: string;
  name: string;
  role: KreditPartnerRole;
  category: KreditPartnerCategory;
  /** Metals this partner supports as collateral / till (gold, silver). */
  metals: Metal[];
  city: string;
  status: "active" | "paused";
  /** Provider book: max EUR they will underwrite. */
  capacityEur: number;
  /** Provider book: EUR currently outstanding on lines they funded. */
  fundedEur: number;
  /** Acceptor book: cumulative spend accepted. */
  acceptedVolumeEur: number;
  createdAt: string;
}

export interface MetalKredit {
  id: string;
  walletId: string;
  metal: Metal;
  /** Grams locked as collateral. */
  collateralGrams: number;
  /** EUR drawn (principal outstanding). */
  principalEur: number;
  /** Remaining spendable drawn credit (after merchant spends). */
  availableEur: number;
  /** One-time service fee charged at open (not interest). */
  serviceFeeEur: number;
  /** Max LTV used when opening (0–1). */
  ltv: number;
  status: KreditStatus;
  spendAt: KreditSpendAt;
  /** Partner shop that underwrote this line (optional — AURIX book if absent). */
  providerPartnerId?: string;
  createdAt: string;
  repaidAt?: string;
  note?: string;
}

export interface PracticeState {
  practiceEnabled: boolean;
  activeWalletId: string;
  wallets: Wallet[];
  transactions: AppTxn[];
  vouchers: Voucher[];
  kidsCoinPlans: KidsCoinPlan[];
  kredits: MetalKredit[];
  kreditPartners: KreditPartner[];
}

export const PRACTICE_PRICES = {
  goldEurPerGram: 80,
  silverEurPerGram: 0.95,
  feeRate: 0.005,
  /** Indicative B2B wholesale band when buying bulk gold into a company wallet. */
  wholesaleBusinessFeeRate: 0.0025,
} as const;
