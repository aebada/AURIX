"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  PRACTICE_PRICES,
  type AppTxn,
  type BusinessRole,
  type Metal,
  type PendingSpend,
  type PocketBalances,
  type PracticeState,
  type TeamInvite,
  type TeamMember,
  type KidsCoinPlan,
  type KreditPartner,
  type KreditPartnerCategory,
  type KreditPartnerRole,
  type KreditSpendAt,
  type MetalKredit,
  type Voucher,
  type VoucherAudience,
  type VoucherSpendAt,
  type VoucherUnit,
  type Wallet,
  type WalletKind,
} from "./types";
import { seedKreditPartners } from "@/lib/kredit";

const BPC_GRAMS = 0.0001;
/** Practice max loan-to-value against locked metal. */
export const KREDIT_MAX_LTV = 0.6;
/** One-time service fee rate (Islamic-style — not interest). */
export const KREDIT_SERVICE_FEE_RATE = 0.015;

export type CreateVoucherOpts = {
  note?: string;
  fromWalletId?: string;
  audience?: VoucherAudience;
  spendAt?: VoucherSpendAt;
  unit?: VoucherUnit;
  /** When unit is gold_bpc, face value in BPC coins. */
  amountBpc?: number;
  /** Gift recipient name/email — marks voucher as gifted at create. */
  giftTo?: string;
};

const STORAGE_KEY = "aurix.app.practice.v3";
const CHANGE_EVENT = "aurix-practice-change";

function fmtEur(v: number) {
  return `€${v.toLocaleString("en-EU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtGrams(v: number) {
  if (v >= 100) return `${v.toFixed(1)} g`;
  if (v >= 10) return `${v.toFixed(2)} g`;
  return `${v.toFixed(3)} g`;
}

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function emptyPockets(seed?: Partial<PocketBalances>): PocketBalances {
  return {
    fiatEur: seed?.fiatEur ?? 0,
    goldGrams: seed?.goldGrams ?? 0,
    silverGrams: seed?.silverGrams ?? 0,
  };
}

function seedWallets(): Wallet[] {
  const personalId = "w_personal";
  const businessId = "w_business";
  const kidsId = "w_kids";
  const savingsId = "w_savings";

  return [
    {
      id: personalId,
      kind: "personal",
      name: "Personal",
      currency: "EUR",
      balances: emptyPockets({
        fiatEur: 10000,
        goldGrams: 25,
        silverGrams: 500,
      }),
    },
    {
      id: businessId,
      kind: "business",
      name: "AURIX Labs GmbH",
      currency: "EUR",
      balances: emptyPockets({
        fiatEur: 50000,
        goldGrams: 100,
        silverGrams: 0,
      }),
      business: {
        companyName: "AURIX Labs GmbH",
        role: "owner",
        members: [
          {
            id: "m1",
            name: "You (Owner)",
            email: "you@aurixapp.de",
            role: "owner",
            salaryEur: 4200,
            salarySplit: { fiatPct: 70, goldPct: 25, silverPct: 5 },
          },
          {
            id: "m2",
            name: "Alex Finance",
            email: "alex@aurixapp.de",
            role: "finance",
            salaryEur: 3100,
            salarySplit: { fiatPct: 80, goldPct: 15, silverPct: 5 },
          },
          {
            id: "m3",
            name: "Sam Ops",
            email: "sam@aurixapp.de",
            role: "member",
            salaryEur: 2600,
            salarySplit: { fiatPct: 60, goldPct: 30, silverPct: 10 },
          },
        ],
        invites: [],
      },
    },
    {
      id: kidsId,
      kind: "kids",
      name: "Kids · Mia",
      currency: "EUR",
      parentId: personalId,
      monthlyLimitEur: 150,
      spentThisMonthEur: 32.5,
      pendingApprovals: [],
      balances: emptyPockets({
        fiatEur: 80,
        goldGrams: 2,
        silverGrams: 20,
      }),
    },
    {
      id: savingsId,
      kind: "savings",
      name: "Gold Vault",
      currency: "EUR",
      parentId: personalId,
      balances: emptyPockets({
        fiatEur: 0,
        goldGrams: 10,
        silverGrams: 0,
      }),
    },
  ];
}

function seedState(): PracticeState {
  const wallets = seedWallets();
  return {
    practiceEnabled: true,
    activeWalletId: wallets[0]!.id,
    wallets,
    transactions: [
      {
        id: "seed",
        walletId: wallets[0]!.id,
        kind: "deposit",
        label: "Practice account seeded",
        amountLabel: `+${fmtEur(10000)}`,
        createdAt: new Date().toISOString(),
      },
    ],
    vouchers: [],
    kidsCoinPlans: [],
    kredits: [],
    kreditPartners: seedKreditPartners(),
  };
}

let cachedRaw: string | null = null;
let cachedState: PracticeState | null = null;

function readState(): PracticeState {
  if (typeof window === "undefined") return seedState();
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw && cachedState) return cachedState;
  cachedRaw = raw;
  if (!raw) {
    cachedState = seedState();
    return cachedState;
  }
  try {
    const parsed = JSON.parse(raw) as PracticeState;
    cachedState = {
      ...seedState(),
      ...parsed,
      vouchers: (parsed.vouchers ?? []).map((v) => ({
        ...v,
        unit: v.unit ?? "eur",
        audience: v.audience ?? "individual",
        spendAt: v.spendAt ?? "any_partner",
      })),
      kidsCoinPlans: parsed.kidsCoinPlans ?? [],
      kredits: (parsed.kredits ?? []).map((k) => ({
        ...k,
        availableEur: k.availableEur ?? k.principalEur,
      })),
      kreditPartners:
        parsed.kreditPartners?.length
          ? parsed.kreditPartners
          : seedKreditPartners(),
    };
  } catch {
    cachedState = seedState();
  }
  return cachedState;
}

function writeState(next: PracticeState) {
  cachedState = next;
  cachedRaw = JSON.stringify(next);
  window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

function getServerSnapshot(): PracticeState {
  return seedState();
}

function walletTotalEur(
  w: Wallet,
  prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
) {
  const b = w.balances;
  const goldPx =
    prices?.goldEurPerGram && prices.goldEurPerGram > 0
      ? prices.goldEurPerGram
      : PRACTICE_PRICES.goldEurPerGram;
  const silverPx =
    prices?.silverEurPerGram && prices.silverEurPerGram > 0
      ? prices.silverEurPerGram
      : PRACTICE_PRICES.silverEurPerGram;
  return b.fiatEur + b.goldGrams * goldPx + b.silverGrams * silverPx;
}

function pushTxn(
  state: PracticeState,
  walletId: string,
  kind: AppTxn["kind"],
  label: string,
  amountLabel: string,
): PracticeState {
  const txn: AppTxn = {
    id: uid("tx"),
    walletId,
    kind,
    label,
    amountLabel,
    createdAt: new Date().toISOString(),
  };
  const transactions = [txn, ...state.transactions].slice(0, 80);
  return { ...state, transactions };
}

function updateWallet(
  state: PracticeState,
  walletId: string,
  fn: (w: Wallet) => Wallet,
): PracticeState {
  return {
    ...state,
    wallets: state.wallets.map((w) => (w.id === walletId ? fn(w) : w)),
  };
}

export function formatEur(v: number) {
  return fmtEur(v);
}

export function formatGrams(v: number) {
  return fmtGrams(v);
}

export function kindLabel(kind: WalletKind) {
  switch (kind) {
    case "personal":
      return "Personal";
    case "business":
      return "Business";
    case "kids":
      return "Kids / Family";
    case "savings":
      return "Savings / Vault";
  }
}

interface PracticeApi {
  state: PracticeState;
  activeWallet: Wallet;
  practiceEnabled: boolean;
  setPracticeEnabled: (v: boolean) => void;
  setActiveWallet: (id: string) => void;
  reset: () => void;
  walletTotal: (
    w: Wallet,
    prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
  ) => number;
  buy: (metal: Metal, fiatAmount: number, spotEurPerGram: number) => string | null;
  /**
   * Business wholesale buy by grams — lower spread than retail, business wallet
   * only. Returns error string or null on success.
   */
  buyWholesaleGold: (
    grams: number,
    spreadPct?: number,
    spotEurPerGram?: number,
  ) => string | null;
  sell: (metal: Metal, grams: number, spotEurPerGram: number) => string | null;
  sendExternal: (amountEur: number, toLabel: string) => string | null;
  receiveExternal: (amountEur: number, fromLabel: string) => string | null;
  transferBetweenWallets: (
    fromId: string,
    toId: string,
    amountEur: number,
  ) => string | null;
  contributeToVault: (grams: number) => string | null;
  createVoucher: (
    amountEur: number,
    noteOrOpts?: string | CreateVoucherOpts,
    fromWalletId?: string,
  ) => string | null;
  giftVoucher: (voucherId: string, giftTo: string) => string | null;
  redeemVoucher: (code: string, intoWalletId: string) => string | null;
  inviteTeamMember: (email: string, role: BusinessRole) => string | null;
  /** Update an employee's default salary + metal/fiat split. */
  setEmployeeSalary: (
    memberId: string,
    salaryEur: number,
    split: { fiatPct: number; goldPct: number; silverPct: number },
  ) => string | null;
  /**
   * Pay one employee: debit Business fiat for gross salary, credit employee
   * Personal wallet with fiat + gold + silver per the split percentages.
   */
  payMetalSalary: (
    memberId: string,
    salaryEur?: number,
    prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
  ) => string | null;
  /** Run metal salary for every team member that has a salary configured. */
  runMetalPayrollBatch: (
    prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
  ) => string | null;
  requestKidsSpend: (amountEur: number, label: string) => string | null;
  resolveKidsSpend: (
    approvalId: string,
    approve: boolean,
  ) => string | null;
  addKidsWallet: (name: string) => string | null;
  /** Parent monthly coin plan for a child — accumulates until collect. */
  subscribeKidsCoins: (
    childWalletId: string,
    monthlyBpc: number,
    note?: string,
  ) => string | null;
  setKidsCoinPlanStatus: (
    planId: string,
    status: "active" | "paused" | "cancelled",
  ) => string | null;
  /** Simulate next monthly contribution (debit Personal fiat → lock BPC). */
  contributeKidsCoins: (planId: string) => string | null;
  /** Move accumulated BPC into the child's gold pocket. */
  collectKidsCoins: (planId: string) => string | null;
  openKredit: (input: {
    metal: Metal;
    collateralGrams: number;
    principalEur: number;
    spendAt?: KreditSpendAt;
    providerPartnerId?: string;
    note?: string;
  }) => string | null;
  repayKredit: (kreditId: string) => string | null;
  /** Spend drawn Kredit at an accepting merchant / shop. */
  spendKreditAtPartner: (
    kreditId: string,
    partnerId: string,
    amountEur: number,
  ) => string | null;
  registerKreditPartner: (input: {
    name: string;
    role: KreditPartnerRole;
    category: KreditPartnerCategory;
    metals: Metal[];
    city: string;
    capacityEur?: number;
  }) => string | null;
  setKreditPartnerRole: (
    partnerId: string,
    role: KreditPartnerRole,
  ) => string | null;
  txnsForActive: AppTxn[];
  vouchers: Voucher[];
  kidsCoinPlans: KidsCoinPlan[];
  kredits: MetalKredit[];
  kreditPartners: KreditPartner[];
}

const PracticeContext = createContext<PracticeApi | null>(null);

export function PracticeProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readState, getServerSnapshot);

  const activeWallet =
    state.wallets.find((w) => w.id === state.activeWalletId) ??
    state.wallets[0]!;

  const setPracticeEnabled = useCallback((v: boolean) => {
    writeState({ ...readState(), practiceEnabled: v });
  }, []);

  const setActiveWallet = useCallback((id: string) => {
    const s = readState();
    if (!s.wallets.some((w) => w.id === id)) return;
    writeState({ ...s, activeWalletId: id });
  }, []);

  const reset = useCallback(() => {
    writeState(seedState());
  }, []);

  const buy = useCallback(
    (metal: Metal, fiatAmount: number, spotEurPerGram: number) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (fiatAmount <= 0) return "Enter an amount greater than zero";
      if (!Number.isFinite(spotEurPerGram) || spotEurPerGram <= 0) {
        return "Live metal price unavailable — cannot execute trade";
      }
      // Fee-inclusive model matching MetalCheckout.php & backend /payments/buy:
      // user pays fiatAmount; 0.5% fee is deducted; net buys metal at live spot.
      const fee = Number((fiatAmount * PRACTICE_PRICES.feeRate).toFixed(2));
      const net = Math.max(0.01, Number((fiatAmount - fee).toFixed(2)));
      const w = s.wallets.find((x) => x.id === s.activeWalletId);
      if (!w) return "No active wallet";
      if (w.kind === "kids") {
        const limit = w.monthlyLimitEur ?? 0;
        const spent = w.spentThisMonthEur ?? 0;
        if (spent + fiatAmount > limit + 1e-9) {
          return `Kids limit exceeded (limit ${fmtEur(limit)} / month)`;
        }
      }
      if (fiatAmount > w.balances.fiatEur + 1e-9) {
        return `Insufficient fiat (need ${fmtEur(fiatAmount)})`;
      }
      const grams = Number((net / spotEurPerGram).toFixed(6));
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: Number((cur.balances.fiatEur - fiatAmount).toFixed(2)),
          goldGrams:
            metal === "gold"
              ? cur.balances.goldGrams + grams
              : cur.balances.goldGrams,
          silverGrams:
            metal === "silver"
              ? cur.balances.silverGrams + grams
              : cur.balances.silverGrams,
        },
        spentThisMonthEur:
          cur.kind === "kids"
            ? (cur.spentThisMonthEur ?? 0) + fiatAmount
            : cur.spentThisMonthEur,
      }));
      next = pushTxn(
        next,
        w.id,
        "buy",
        `Practice buy ${metal} @ ${fmtEur(spotEurPerGram)}/g`,
        `+${fmtGrams(grams)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const buyWholesaleGold = useCallback(
    (grams: number, spreadPct?: number, spotEurPerGram?: number) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (grams <= 0) return "Enter grams greater than zero";
      const w = s.wallets.find((x) => x.id === s.activeWalletId);
      if (!w) return "No active wallet";
      if (w.kind !== "business") {
        return "Wholesale gold is for the Business wallet — switch wallets first.";
      }
      const price =
        spotEurPerGram && Number.isFinite(spotEurPerGram) && spotEurPerGram > 0
          ? spotEurPerGram
          : PRACTICE_PRICES.goldEurPerGram;
      const metalCost = grams * price;
      const rate = spreadPct ?? PRACTICE_PRICES.wholesaleBusinessFeeRate;
      const fee = Number((metalCost * rate).toFixed(2));
      const total = Number((metalCost + fee).toFixed(2));
      if (total > w.balances.fiatEur + 1e-9) {
        return `Insufficient fiat (need ${fmtEur(total)})`;
      }
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: Number((cur.balances.fiatEur - total).toFixed(2)),
          goldGrams: cur.balances.goldGrams + grams,
        },
      }));
      next = pushTxn(
        next,
        w.id,
        "buy",
        `Wholesale gold @ ${fmtEur(price)}/g (${(rate * 100).toFixed(2)}% spread)`,
        `+${fmtGrams(grams)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const sell = useCallback(
    (metal: Metal, grams: number, spotEurPerGram: number) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (grams <= 0) return "Enter an amount greater than zero";
      if (!Number.isFinite(spotEurPerGram) || spotEurPerGram <= 0) {
        return "Live metal price unavailable — cannot execute trade";
      }
      const w = s.wallets.find((x) => x.id === s.activeWalletId);
      if (!w) return "No active wallet";
      const held =
        metal === "gold" ? w.balances.goldGrams : w.balances.silverGrams;
      if (grams > held + 1e-9) return `Insufficient ${metal}`;
      const gross = grams * spotEurPerGram;
      const fee = Number((gross * PRACTICE_PRICES.feeRate).toFixed(2));
      const net = Number((gross - fee).toFixed(2));
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: Number((cur.balances.fiatEur + net).toFixed(2)),
          goldGrams:
            metal === "gold"
              ? cur.balances.goldGrams - grams
              : cur.balances.goldGrams,
          silverGrams:
            metal === "silver"
              ? cur.balances.silverGrams - grams
              : cur.balances.silverGrams,
        },
      }));
      next = pushTxn(
        next,
        w.id,
        "sell",
        `Practice sell ${metal} @ ${fmtEur(spotEurPerGram)}/g`,
        `-${fmtGrams(grams)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const sendExternal = useCallback((amountEur: number, toLabel: string) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    if (amountEur <= 0) return "Enter an amount greater than zero";
    const w = s.wallets.find((x) => x.id === s.activeWalletId);
    if (!w) return "No active wallet";
    if (amountEur > w.balances.fiatEur + 1e-9) return "Insufficient fiat";
    if (w.kind === "kids") {
      const limit = w.monthlyLimitEur ?? 0;
      const spent = w.spentThisMonthEur ?? 0;
      if (spent + amountEur > limit + 1e-9) {
        return `Kids limit exceeded — request parent approval instead`;
      }
    }
    let next = updateWallet(s, w.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur: cur.balances.fiatEur - amountEur,
      },
      spentThisMonthEur:
        cur.kind === "kids"
          ? (cur.spentThisMonthEur ?? 0) + amountEur
          : cur.spentThisMonthEur,
    }));
    next = pushTxn(
      next,
      w.id,
      "transfer",
      `Send to ${toLabel}`,
      `-${fmtEur(amountEur)}`,
    );
    writeState(next);
    return null;
  }, []);

  const receiveExternal = useCallback(
    (amountEur: number, fromLabel: string) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (amountEur <= 0) return "Enter an amount greater than zero";
      const w = s.wallets.find((x) => x.id === s.activeWalletId);
      if (!w) return "No active wallet";
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur + amountEur,
        },
      }));
      next = pushTxn(
        next,
        w.id,
        "deposit",
        `Receive from ${fromLabel}`,
        `+${fmtEur(amountEur)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const transferBetweenWallets = useCallback(
    (fromId: string, toId: string, amountEur: number) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (fromId === toId) return "Choose two different wallets";
      if (amountEur <= 0) return "Enter an amount greater than zero";
      const from = s.wallets.find((x) => x.id === fromId);
      const to = s.wallets.find((x) => x.id === toId);
      if (!from || !to) return "Wallet not found";
      if (amountEur > from.balances.fiatEur + 1e-9) return "Insufficient fiat";
      let next = updateWallet(s, fromId, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur - amountEur,
        },
      }));
      next = updateWallet(next, toId, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur + amountEur,
        },
      }));
      next = pushTxn(
        next,
        fromId,
        "transfer",
        `Transfer to ${to.name}`,
        `-${fmtEur(amountEur)}`,
      );
      next = pushTxn(
        next,
        toId,
        "transfer",
        `Transfer from ${from.name}`,
        `+${fmtEur(amountEur)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const contributeToVault = useCallback((grams: number) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    if (grams <= 0) return "Enter grams greater than zero";
    const personal = s.wallets.find((w) => w.kind === "personal");
    const vault = s.wallets.find((w) => w.kind === "savings");
    if (!personal || !vault) return "Vault not found";
    if (grams > personal.balances.goldGrams + 1e-9) {
      return "Insufficient free gold in Personal";
    }
    let next = updateWallet(s, personal.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        goldGrams: cur.balances.goldGrams - grams,
      },
    }));
    next = updateWallet(next, vault.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        goldGrams: cur.balances.goldGrams + grams,
      },
    }));
    next = pushTxn(
      next,
      vault.id,
      "transfer",
      "Vault contribution",
      `+${fmtGrams(grams)} gold`,
    );
    writeState(next);
    return null;
  }, []);

  const createVoucher = useCallback(
    (amountEur: number, noteOrOpts?: string | CreateVoucherOpts, fromWalletId?: string) => {
      const opts: CreateVoucherOpts =
        typeof noteOrOpts === "string" || noteOrOpts === undefined
          ? { note: noteOrOpts, fromWalletId }
          : { ...noteOrOpts, fromWalletId: noteOrOpts.fromWalletId ?? fromWalletId };

      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";

      const unit: VoucherUnit = opts.unit ?? "eur";
      const audience: VoucherAudience = opts.audience ?? "individual";
      const spendAt: VoucherSpendAt = opts.spendAt ?? "any_partner";
      const giftTo = opts.giftTo?.trim() || undefined;
      const walletId = opts.fromWalletId ?? s.activeWalletId;
      const w = s.wallets.find((x) => x.id === walletId);
      if (!w) return "No active wallet";

      let faceEur = amountEur;
      let amountBpc: number | undefined;
      let debitFiat = 0;
      let debitGold = 0;

      if (unit === "gold_bpc") {
        amountBpc = Math.max(0, Math.round(opts.amountBpc ?? amountEur));
        if (amountBpc <= 0) return "Enter BPC coins greater than zero";
        debitGold = amountBpc * BPC_GRAMS;
        faceEur = Number((debitGold * PRACTICE_PRICES.goldEurPerGram).toFixed(2));
        if (debitGold > w.balances.goldGrams + 1e-12) {
          return "Insufficient gold coins in this wallet";
        }
      } else {
        if (faceEur <= 0) return "Enter an amount greater than zero";
        debitFiat = faceEur;
        if (debitFiat > w.balances.fiatEur + 1e-9) return "Insufficient fiat";
      }

      const code = `RV-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const voucher: Voucher = {
        id: uid("v"),
        code,
        amountEur: faceEur,
        amountBpc,
        unit,
        audience,
        spendAt,
        status: giftTo ? "gifted" : "active",
        fromWalletId: w.id,
        giftTo,
        createdAt: new Date().toISOString(),
        note: opts.note,
      };

      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur - debitFiat,
          goldGrams: cur.balances.goldGrams - debitGold,
        },
      }));
      next = { ...next, vouchers: [voucher, ...next.vouchers] };
      const label = giftTo
        ? `Gift Revolution Voucher ${code} → ${giftTo}`
        : `Created Revolution Voucher ${code}`;
      next = pushTxn(
        next,
        w.id,
        "voucher",
        label,
        unit === "gold_bpc"
          ? `-${amountBpc} BPC`
          : `-${fmtEur(faceEur)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const giftVoucher = useCallback((voucherId: string, giftTo: string) => {
    const s = readState();
    if (!giftTo.trim()) return "Enter a recipient";
    const v = s.vouchers.find((x) => x.id === voucherId);
    if (!v || v.status !== "active") return "Voucher not available";
    writeState({
      ...s,
      vouchers: s.vouchers.map((x) =>
        x.id === voucherId
          ? { ...x, status: "gifted" as const, giftTo: giftTo.trim() }
          : x,
      ),
    });
    return null;
  }, []);

  const redeemVoucher = useCallback((code: string, intoWalletId: string) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    const normalized = code.trim().toUpperCase();
    const v = s.vouchers.find(
      (x) => x.code === normalized && (x.status === "active" || x.status === "gifted"),
    );
    if (!v) return "Invalid or already redeemed code";
    if (!s.wallets.some((w) => w.id === intoWalletId)) return "Wallet not found";
    const unit = v.unit ?? "eur";
    const bpc = v.amountBpc ?? 0;
    const goldGrams = unit === "gold_bpc" ? bpc * BPC_GRAMS : 0;
    let next = updateWallet(s, intoWalletId, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur:
          unit === "eur" ? cur.balances.fiatEur + v.amountEur : cur.balances.fiatEur,
        goldGrams: cur.balances.goldGrams + goldGrams,
      },
    }));
    next = {
      ...next,
      vouchers: next.vouchers.map((x) =>
        x.id === v.id
          ? {
              ...x,
              status: "redeemed" as const,
              redeemedIntoWalletId: intoWalletId,
            }
          : x,
      ),
    };
    next = pushTxn(
      next,
      intoWalletId,
      "voucher",
      `Redeemed ${v.code}`,
      unit === "gold_bpc" ? `+${bpc} BPC` : `+${fmtEur(v.amountEur)}`,
    );
    writeState(next);
    return null;
  }, []);

  const inviteTeamMember = useCallback(
    (email: string, role: BusinessRole) => {
      const s = readState();
      const biz = s.wallets.find((w) => w.kind === "business");
      if (!biz?.business) return "No business wallet";
      if (!email.trim()) return "Enter an email";
      const invite: TeamInvite = {
        id: uid("inv"),
        email: email.trim().toLowerCase(),
        role,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      const member: TeamMember = {
        id: uid("m"),
        name: email.split("@")[0] ?? "Member",
        email: invite.email,
        role,
        salaryEur: 2500,
        salarySplit: { fiatPct: 70, goldPct: 20, silverPct: 10 },
      };
      let next = updateWallet(s, biz.id, (cur) => ({
        ...cur,
        business: cur.business
          ? {
              ...cur.business,
              invites: [invite, ...cur.business.invites],
              members: [...cur.business.members, member],
            }
          : cur.business,
      }));
      next = pushTxn(
        next,
        biz.id,
        "invite",
        `Invited ${invite.email} as ${role}`,
        "—",
      );
      writeState(next);
      return null;
    },
    [],
  );

  const setEmployeeSalary = useCallback(
    (
      memberId: string,
      salaryEur: number,
      split: { fiatPct: number; goldPct: number; silverPct: number },
    ) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      if (salaryEur < 0) return "Salary cannot be negative";
      const sum = split.fiatPct + split.goldPct + split.silverPct;
      if (Math.abs(sum - 100) > 0.01) {
        return "Fiat + gold + silver percentages must add up to 100%";
      }
      if (split.fiatPct < 0 || split.goldPct < 0 || split.silverPct < 0) {
        return "Percentages cannot be negative";
      }
      const biz = s.wallets.find((w) => w.kind === "business");
      if (!biz?.business) return "Business wallet missing";
      if (!biz.business.members.some((m) => m.id === memberId)) {
        return "Employee not found";
      }
      writeState(
        updateWallet(s, biz.id, (cur) => ({
          ...cur,
          business: cur.business
            ? {
                ...cur.business,
                members: cur.business.members.map((m) =>
                  m.id === memberId
                    ? {
                        ...m,
                        salaryEur,
                        salarySplit: {
                          fiatPct: split.fiatPct,
                          goldPct: split.goldPct,
                          silverPct: split.silverPct,
                        },
                      }
                    : m,
                ),
              }
            : cur.business,
        })),
      );
      return null;
    },
    [],
  );

  function applyMetalSalary(
    state: PracticeState,
    member: TeamMember,
    grossEur: number,
    prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
  ): { next: PracticeState; error: string | null } {
    const biz = state.wallets.find((w) => w.kind === "business");
    const personal = state.wallets.find((w) => w.kind === "personal");
    if (!biz?.business || !personal) {
      return { next: state, error: "Business or Personal wallet missing" };
    }
    if (grossEur <= 0) {
      return { next: state, error: `Set a salary for ${member.name} first` };
    }
    const split = member.salarySplit ?? {
      fiatPct: 70,
      goldPct: 20,
      silverPct: 10,
    };
    const sum = split.fiatPct + split.goldPct + split.silverPct;
    if (Math.abs(sum - 100) > 0.01) {
      return {
        next: state,
        error: `Invalid split for ${member.name} — must total 100%`,
      };
    }
    if (grossEur > biz.balances.fiatEur + 1e-9) {
      return {
        next: state,
        error: `Insufficient Business fiat for ${member.name} (need ${fmtEur(grossEur)})`,
      };
    }

    const fiatEur = (grossEur * split.fiatPct) / 100;
    const goldEur = (grossEur * split.goldPct) / 100;
    const silverEur = (grossEur * split.silverPct) / 100;
    if (goldEur > 0 && (!prices?.goldEurPerGram || prices.goldEurPerGram <= 0)) {
      return { next: state, error: "Live gold price unavailable — cannot run metal payroll" };
    }
    if (silverEur > 0 && (!prices?.silverEurPerGram || prices.silverEurPerGram <= 0)) {
      return { next: state, error: "Live silver price unavailable — cannot run metal payroll" };
    }
    const goldGrams = goldEur > 0 ? goldEur / prices!.goldEurPerGram! : 0;
    const silverGrams = silverEur > 0 ? silverEur / prices!.silverEurPerGram! : 0;

    let next = updateWallet(state, biz.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur: cur.balances.fiatEur - grossEur,
      },
    }));
    next = updateWallet(next, personal.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur: cur.balances.fiatEur + fiatEur,
        goldGrams: cur.balances.goldGrams + goldGrams,
        silverGrams: cur.balances.silverGrams + silverGrams,
      },
    }));
    const metalParts = [
      split.goldPct > 0 ? `${fmtGrams(goldGrams)} Au` : null,
      split.silverPct > 0 ? `${fmtGrams(silverGrams)} Ag` : null,
      split.fiatPct > 0 ? fmtEur(fiatEur) : null,
    ]
      .filter(Boolean)
      .join(" · ");
    next = pushTxn(
      next,
      biz.id,
      "payroll",
      `Metal salary → ${member.name}`,
      `-${fmtEur(grossEur)}`,
    );
    next = pushTxn(
      next,
      personal.id,
      "payroll",
      `Salary from ${biz.business.companyName} (${member.name})`,
      `+${metalParts}`,
    );
    return { next, error: null };
  }

  const payMetalSalary = useCallback(
    (
      memberId: string,
      salaryEur?: number,
      prices?: { goldEurPerGram?: number; silverEurPerGram?: number },
    ) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const biz = s.wallets.find((w) => w.kind === "business");
      if (!biz?.business) return "Business wallet missing";
      const member = biz.business.members.find((m) => m.id === memberId);
      if (!member) return "Employee not found";
      const gross = salaryEur ?? member.salaryEur ?? 0;
      const { next, error } = applyMetalSalary(s, member, gross, prices);
      if (error) return error;
      writeState(next);
      return null;
    },
    [],
  );

  const runMetalPayrollBatch = useCallback(
    (prices?: { goldEurPerGram?: number; silverEurPerGram?: number }) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const biz = s.wallets.find((w) => w.kind === "business");
      if (!biz?.business) return "Business wallet missing";
      const paid = biz.business.members.filter((m) => (m.salaryEur ?? 0) > 0);
      if (paid.length === 0) return "No employees have a salary configured";

      let next = s;
      for (const member of paid) {
        const result = applyMetalSalary(next, member, member.salaryEur ?? 0, prices);
        if (result.error) return result.error;
        next = result.next;
      }
      writeState(next);
      return null;
    },
    [],
  );

  const requestKidsSpend = useCallback(
    (amountEur: number, label: string) => {
      const s = readState();
      const kids = s.wallets.find((w) => w.id === s.activeWalletId);
      if (!kids || kids.kind !== "kids") {
        return "Switch to a Kids wallet first";
      }
      if (amountEur <= 0) return "Enter an amount greater than zero";
      const approval: PendingSpend = {
        id: uid("ap"),
        amountEur,
        label: label.trim() || "Spend request",
        createdAt: new Date().toISOString(),
        status: "pending",
      };
      writeState(
        updateWallet(s, kids.id, (cur) => ({
          ...cur,
          pendingApprovals: [approval, ...(cur.pendingApprovals ?? [])],
        })),
      );
      return null;
    },
    [],
  );

  const resolveKidsSpend = useCallback(
    (approvalId: string, approve: boolean) => {
      const s = readState();
      const kids = s.wallets.find(
        (w) =>
          w.kind === "kids" &&
          (w.pendingApprovals ?? []).some((a) => a.id === approvalId),
      );
      if (!kids) return "Request not found";
      const approval = (kids.pendingApprovals ?? []).find(
        (a) => a.id === approvalId,
      );
      if (!approval || approval.status !== "pending") return "Already resolved";
      let next = updateWallet(s, kids.id, (cur) => ({
        ...cur,
        pendingApprovals: (cur.pendingApprovals ?? []).map((a) =>
          a.id === approvalId
            ? {
                ...a,
                status: approve ? ("approved" as const) : ("denied" as const),
              }
            : a,
        ),
      }));
      if (approve) {
        const parent =
          s.wallets.find((w) => w.id === kids.parentId) ??
          s.wallets.find((w) => w.kind === "personal");
        if (!parent) return "Parent wallet missing";
        if (approval.amountEur > parent.balances.fiatEur + 1e-9) {
          return "Parent wallet has insufficient fiat";
        }
        next = updateWallet(next, parent.id, (cur) => ({
          ...cur,
          balances: {
            ...cur.balances,
            fiatEur: cur.balances.fiatEur - approval.amountEur,
          },
        }));
        next = updateWallet(next, kids.id, (cur) => ({
          ...cur,
          balances: {
            ...cur.balances,
            fiatEur: cur.balances.fiatEur + approval.amountEur,
          },
          spentThisMonthEur:
            (cur.spentThisMonthEur ?? 0) + approval.amountEur,
        }));
        next = pushTxn(
          next,
          kids.id,
          "approve",
          `Approved: ${approval.label}`,
          `+${fmtEur(approval.amountEur)}`,
        );
      }
      writeState(next);
      return null;
    },
    [],
  );

  const addKidsWallet = useCallback((name: string) => {
    const s = readState();
    if (!name.trim()) return "Enter a name";
    const personal = s.wallets.find((w) => w.kind === "personal");
    if (!personal) return "Personal wallet missing";
    const wallet: Wallet = {
      id: uid("w_kids"),
      kind: "kids",
      name: `Kids · ${name.trim()}`,
      currency: "EUR",
      parentId: personal.id,
      monthlyLimitEur: 100,
      spentThisMonthEur: 0,
      pendingApprovals: [],
      balances: emptyPockets({ fiatEur: 25 }),
    };
    writeState({
      ...s,
      wallets: [...s.wallets, wallet],
      activeWalletId: wallet.id,
    });
    return null;
  }, []);

  const subscribeKidsCoins = useCallback(
    (childWalletId: string, monthlyBpc: number, note?: string) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const child = s.wallets.find((w) => w.id === childWalletId && w.kind === "kids");
      if (!child) return "Choose a kids wallet";
      if (!(monthlyBpc > 0)) return "Enter monthly coins greater than zero";
      const existing = (s.kidsCoinPlans ?? []).find(
        (p) => p.childWalletId === childWalletId && p.status !== "cancelled",
      );
      if (existing) return "This child already has an active or paused plan";
      const now = new Date();
      const next = new Date(now);
      next.setMonth(next.getMonth() + 1);
      const plan: KidsCoinPlan = {
        id: uid("kplan"),
        childWalletId,
        monthlyBpc: Math.round(monthlyBpc),
        status: "active",
        accumulatedBpc: 0,
        collectedBpc: 0,
        createdAt: now.toISOString(),
        nextContributionAt: next.toISOString(),
        note,
      };
      writeState({
        ...s,
        kidsCoinPlans: [plan, ...(s.kidsCoinPlans ?? [])],
      });
      return null;
    },
    [],
  );

  const setKidsCoinPlanStatus = useCallback(
    (planId: string, status: "active" | "paused" | "cancelled") => {
      const s = readState();
      const plan = (s.kidsCoinPlans ?? []).find((p) => p.id === planId);
      if (!plan) return "Plan not found";
      writeState({
        ...s,
        kidsCoinPlans: s.kidsCoinPlans.map((p) =>
          p.id === planId ? { ...p, status } : p,
        ),
      });
      return null;
    },
    [],
  );

  const contributeKidsCoins = useCallback((planId: string) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    const plan = (s.kidsCoinPlans ?? []).find((p) => p.id === planId);
    if (!plan || plan.status !== "active") return "Plan is not active";
    const personal = s.wallets.find((w) => w.kind === "personal");
    if (!personal) return "Personal wallet missing";
    const grams = plan.monthlyBpc * BPC_GRAMS;
    const costEur = Number((grams * PRACTICE_PRICES.goldEurPerGram).toFixed(2));
    if (costEur > personal.balances.fiatEur + 1e-9) {
      return "Insufficient fiat in Personal for this month's coins";
    }
    const now = new Date();
    const nextDue = new Date(now);
    nextDue.setMonth(nextDue.getMonth() + 1);
    let next = updateWallet(s, personal.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur: cur.balances.fiatEur - costEur,
      },
    }));
    next = {
      ...next,
      kidsCoinPlans: next.kidsCoinPlans.map((p) =>
        p.id === planId
          ? {
              ...p,
              accumulatedBpc: p.accumulatedBpc + plan.monthlyBpc,
              lastContributionAt: now.toISOString(),
              nextContributionAt: nextDue.toISOString(),
            }
          : p,
      ),
    };
    const child = next.wallets.find((w) => w.id === plan.childWalletId);
    next = pushTxn(
      next,
      personal.id,
      "kids_invest",
      `Kids coins → ${child?.name ?? "child"} (+${plan.monthlyBpc} BPC locked)`,
      `-${fmtEur(costEur)}`,
    );
    writeState(next);
    return null;
  }, []);

  const collectKidsCoins = useCallback((planId: string) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    const plan = (s.kidsCoinPlans ?? []).find((p) => p.id === planId);
    if (!plan) return "Plan not found";
    if (plan.accumulatedBpc <= 0) return "Nothing to collect yet";
    const child = s.wallets.find((w) => w.id === plan.childWalletId);
    if (!child) return "Kids wallet missing";
    const grams = plan.accumulatedBpc * BPC_GRAMS;
    const moved = plan.accumulatedBpc;
    let next = updateWallet(s, child.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        goldGrams: cur.balances.goldGrams + grams,
      },
    }));
    next = {
      ...next,
      kidsCoinPlans: next.kidsCoinPlans.map((p) =>
        p.id === planId
          ? {
              ...p,
              accumulatedBpc: 0,
              collectedBpc: p.collectedBpc + moved,
            }
          : p,
      ),
    };
    next = pushTxn(
      next,
      child.id,
      "kids_invest",
      `Collected kids coins (+${moved} BPC)`,
      `+${fmtGrams(grams)} Au`,
    );
    writeState(next);
    return null;
  }, []);

  const openKredit = useCallback(
    (input: {
      metal: Metal;
      collateralGrams: number;
      principalEur: number;
      spendAt?: KreditSpendAt;
      providerPartnerId?: string;
      note?: string;
    }) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const w = s.wallets.find((x) => x.id === s.activeWalletId);
      if (!w) return "No active wallet";
      if (w.kind === "kids") return "Kids wallets cannot open Kredit";
      const grams = Number(input.collateralGrams);
      const want = Number(input.principalEur);
      if (!(grams > 0)) return "Enter collateral grams greater than zero";
      if (!(want > 0)) return "Enter a borrow amount greater than zero";
      const available =
        input.metal === "gold" ? w.balances.goldGrams : w.balances.silverGrams;
      if (grams > available + 1e-12) {
        return `Insufficient ${input.metal} in ${w.name}`;
      }
      const px =
        input.metal === "gold"
          ? PRACTICE_PRICES.goldEurPerGram
          : PRACTICE_PRICES.silverEurPerGram;
      const collateralValue = grams * px;
      const maxPrincipal = Number((collateralValue * KREDIT_MAX_LTV).toFixed(2));
      if (want > maxPrincipal + 0.01) {
        return `Max borrow at ${Math.round(KREDIT_MAX_LTV * 100)}% LTV is ${fmtEur(maxPrincipal)}`;
      }
      const principalEur = Number(want.toFixed(2));
      const serviceFeeEur = Number(
        (principalEur * KREDIT_SERVICE_FEE_RATE).toFixed(2),
      );
      const netCredit = Number((principalEur - serviceFeeEur).toFixed(2));

      let provider: KreditPartner | undefined;
      if (input.providerPartnerId) {
        provider = (s.kreditPartners ?? []).find(
          (p) => p.id === input.providerPartnerId,
        );
        if (!provider || provider.status !== "active") {
          return "Credit provider not found or paused";
        }
        if (provider.role === "acceptor") {
          return "This partner only accepts spend — choose a provider";
        }
        if (!provider.metals.includes(input.metal)) {
          return `Provider does not underwrite ${input.metal}`;
        }
        const headroom = provider.capacityEur - provider.fundedEur;
        if (principalEur > headroom + 0.01) {
          return `Provider capacity left: ${fmtEur(Math.max(0, headroom))}`;
        }
      }

      const kredit: MetalKredit = {
        id: uid("kredit"),
        walletId: w.id,
        metal: input.metal,
        collateralGrams: grams,
        principalEur,
        availableEur: netCredit,
        serviceFeeEur,
        ltv: collateralValue > 0 ? principalEur / collateralValue : 0,
        status: "open",
        spendAt: input.spendAt ?? "liquidity",
        providerPartnerId: provider?.id,
        createdAt: new Date().toISOString(),
        note: input.note,
      };
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur + netCredit,
          goldGrams:
            input.metal === "gold"
              ? cur.balances.goldGrams - grams
              : cur.balances.goldGrams,
          silverGrams:
            input.metal === "silver"
              ? cur.balances.silverGrams - grams
              : cur.balances.silverGrams,
        },
      }));
      next = {
        ...next,
        kredits: [kredit, ...(next.kredits ?? [])],
        kreditPartners: provider
          ? next.kreditPartners.map((p) =>
              p.id === provider!.id
                ? { ...p, fundedEur: p.fundedEur + principalEur }
                : p,
            )
          : next.kreditPartners,
      };
      const providerLabel = provider ? ` via ${provider.name}` : "";
      next = pushTxn(
        next,
        w.id,
        "kredit",
        `Kredit open · ${input.metal} ${fmtGrams(grams)} locked${providerLabel}`,
        `+${fmtEur(netCredit)} (fee ${fmtEur(serviceFeeEur)})`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const repayKredit = useCallback((kreditId: string) => {
    const s = readState();
    if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
    const k = (s.kredits ?? []).find((x) => x.id === kreditId);
    if (!k || k.status !== "open") return "Kredit not found or already closed";
    const w = s.wallets.find((x) => x.id === k.walletId);
    if (!w) return "Wallet missing";
    if (k.principalEur > w.balances.fiatEur + 1e-9) {
      return `Need ${fmtEur(k.principalEur)} fiat to repay`;
    }
    let next = updateWallet(s, w.id, (cur) => ({
      ...cur,
      balances: {
        ...cur.balances,
        fiatEur: cur.balances.fiatEur - k.principalEur,
        goldGrams:
          k.metal === "gold"
            ? cur.balances.goldGrams + k.collateralGrams
            : cur.balances.goldGrams,
        silverGrams:
          k.metal === "silver"
            ? cur.balances.silverGrams + k.collateralGrams
            : cur.balances.silverGrams,
      },
    }));
    next = {
      ...next,
      kredits: next.kredits.map((x) =>
        x.id === kreditId
          ? { ...x, status: "repaid" as const, repaidAt: new Date().toISOString() }
          : x,
      ),
    };
    next = pushTxn(
      next,
      w.id,
      "kredit",
      `Kredit repaid · ${k.metal} collateral released`,
      `-${fmtEur(k.principalEur)}`,
    );
    writeState(next);
    return null;
  }, []);

  const spendKreditAtPartner = useCallback(
    (kreditId: string, partnerId: string, amountEur: number) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const k = (s.kredits ?? []).find((x) => x.id === kreditId);
      if (!k || k.status !== "open") return "Open Kredit required";
      const partner = (s.kreditPartners ?? []).find((p) => p.id === partnerId);
      if (!partner || partner.status !== "active") {
        return "Merchant partner not found or paused";
      }
      if (partner.role === "provider") {
        return "This partner only provides credit — pick an acceptor shop";
      }
      const amount = Number(amountEur);
      if (!(amount > 0)) return "Enter a spend amount greater than zero";
      if (amount > k.availableEur + 1e-9) {
        return `Only ${fmtEur(k.availableEur)} left on this Kredit`;
      }
      const w = s.wallets.find((x) => x.id === k.walletId);
      if (!w) return "Wallet missing";
      if (amount > w.balances.fiatEur + 1e-9) {
        return "Insufficient fiat in wallet for this spend";
      }
      let next = updateWallet(s, w.id, (cur) => ({
        ...cur,
        balances: {
          ...cur.balances,
          fiatEur: cur.balances.fiatEur - amount,
        },
      }));
      next = {
        ...next,
        kredits: next.kredits.map((x) =>
          x.id === kreditId
            ? { ...x, availableEur: Number((x.availableEur - amount).toFixed(2)) }
            : x,
        ),
        kreditPartners: next.kreditPartners.map((p) =>
          p.id === partnerId
            ? {
                ...p,
                acceptedVolumeEur: Number(
                  (p.acceptedVolumeEur + amount).toFixed(2),
                ),
              }
            : p,
        ),
      };
      next = pushTxn(
        next,
        w.id,
        "kredit",
        `Kredit spend @ ${partner.name}`,
        `-${fmtEur(amount)}`,
      );
      writeState(next);
      return null;
    },
    [],
  );

  const registerKreditPartner = useCallback(
    (input: {
      name: string;
      role: KreditPartnerRole;
      category: KreditPartnerCategory;
      metals: Metal[];
      city: string;
      capacityEur?: number;
    }) => {
      const s = readState();
      if (!s.practiceEnabled) return "Enable Practice mode in Profile first";
      const name = input.name.trim();
      if (!name) return "Enter a partner / shop name";
      if (!input.metals.length) return "Select gold and/or silver";
      const capacity =
        input.role === "acceptor"
          ? 0
          : Math.max(0, Number(input.capacityEur) || 10000);
      const partner: KreditPartner = {
        id: uid("kp"),
        name,
        role: input.role,
        category: input.category,
        metals: input.metals,
        city: input.city.trim() || "—",
        status: "active",
        capacityEur: capacity,
        fundedEur: 0,
        acceptedVolumeEur: 0,
        createdAt: new Date().toISOString(),
      };
      writeState({
        ...s,
        kreditPartners: [partner, ...(s.kreditPartners ?? [])],
      });
      return null;
    },
    [],
  );

  const setKreditPartnerRole = useCallback(
    (partnerId: string, role: KreditPartnerRole) => {
      const s = readState();
      const partner = (s.kreditPartners ?? []).find((p) => p.id === partnerId);
      if (!partner) return "Partner not found";
      writeState({
        ...s,
        kreditPartners: s.kreditPartners.map((p) =>
          p.id === partnerId ? { ...p, role } : p,
        ),
      });
      return null;
    },
    [],
  );

  const txnsForActive = useMemo(
    () => state.transactions.filter((t) => t.walletId === activeWallet.id),
    [state.transactions, activeWallet.id],
  );

  const value: PracticeApi = {
    state,
    activeWallet,
    practiceEnabled: state.practiceEnabled,
    setPracticeEnabled,
    setActiveWallet,
    reset,
    walletTotal: walletTotalEur,
    buy,
    buyWholesaleGold,
    sell,
    sendExternal,
    receiveExternal,
    transferBetweenWallets,
    contributeToVault,
    createVoucher,
    giftVoucher,
    redeemVoucher,
    inviteTeamMember,
    setEmployeeSalary,
    payMetalSalary,
    runMetalPayrollBatch,
    requestKidsSpend,
    resolveKidsSpend,
    addKidsWallet,
    subscribeKidsCoins,
    setKidsCoinPlanStatus,
    contributeKidsCoins,
    collectKidsCoins,
    openKredit,
    repayKredit,
    spendKreditAtPartner,
    registerKreditPartner,
    setKreditPartnerRole,
    txnsForActive,
    vouchers: state.vouchers,
    kidsCoinPlans: state.kidsCoinPlans ?? [],
    kredits: state.kredits ?? [],
    kreditPartners: state.kreditPartners ?? [],
  };

  return (
    <PracticeContext.Provider value={value}>{children}</PracticeContext.Provider>
  );
}

export function usePractice() {
  const ctx = useContext(PracticeContext);
  if (!ctx) throw new Error("usePractice must be used within PracticeProvider");
  return ctx;
}
