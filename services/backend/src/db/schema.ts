import { pgTable, text, bigint, integer, timestamp, numeric } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("user"), // user | support | admin | super_admin
  kycStatus: text("kyc_status").notNull().default("unverified"), // unverified | pending | verified | rejected
  taxId: text("tax_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id").notNull(),
  accountType: text("account_type").notNull().default("user_wallet"), // user_wallet | system_omnibus | fee_revenue
  asset: text("asset").notNull(), // GOLD | SILVER | FIAT
  availableBalanceAtomic: bigint("available_balance_atomic", { mode: "bigint" }).notNull().default(0n),
  lockedBalanceAtomic: bigint("locked_balance_atomic", { mode: "bigint" }).notNull().default(0n),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const journalTransactions = pgTable("journal_transactions", {
  id: text("id").primaryKey(),
  idempotencyKey: text("idempotency_key").unique(),
  txnType: text("txn_type").notNull(), // deposit | withdrawal | buy_metal | sell_metal | p2p_transfer | etf_trade | fee
  status: text("status").notNull().default("settled"), // pending | settled | failed | reversed
  asset: text("asset").notNull(),
  quoteId: text("quote_id"),
  partnerReference: text("partner_reference"),
  aiFraudScore: numeric("ai_fraud_score"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  settledAt: timestamp("settled_at", { withTimezone: true }),
});

export const ledgerEntries = pgTable("ledger_entries", {
  id: text("id").primaryKey(),
  journalId: text("journal_id").notNull().references(() => journalTransactions.id),
  accountId: text("account_id").notNull().references(() => accounts.id),
  direction: text("direction").notNull(), // DEBIT | CREDIT
  amountAtomic: bigint("amount_atomic", { mode: "bigint" }).notNull(),
  runningBalanceAtomic: bigint("running_balance_atomic", { mode: "bigint" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inquiries = pgTable("inquiries", {
  id: text("id").primaryKey(),
  type: text("type").notNull(), // investor | contact | waitlist
  name: text("name").notNull(),
  email: text("email").notNull(),
  organization: text("organization"),
  message: text("message"),
  status: text("status").notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// London connector order machine (Phase A scaffolding)
export const metalOrdersTable = pgTable("metal_orders", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  metal: text("metal").notNull(), // gold | silver
  grams: numeric("grams").notNull(),
  fiatAmount: numeric("fiat_amount").notNull(),
  fiatCurrency: text("fiat_currency").notNull().default("EUR"),
  status: text("status").notNull().default("quoted"), // quoted | paid | allocated | minted | settled | cancelled | failed
  quoteId: text("quote_id"),
  custodyAllocationId: text("custody_allocation_id"),
  liveMint: text("live_mint").notNull().default("false"),
  practice: text("practice").notNull().default("true"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Phase C ingest shape only — write-blocked while RESERVE_LIVE=false
export const reserveLedgerEntriesTable = pgTable("reserve_ledger_entries", {
  id: text("id").primaryKey(),
  asOf: timestamp("as_of", { withTimezone: true }).notNull(),
  goldGrams: numeric("gold_grams").notNull().default("0"),
  silverGrams: numeric("silver_grams").notNull().default("0"),
  purity: numeric("purity"),
  vaultRef: text("vault_ref"),
  source: text("source").notNull().default("practice_stub"),
  liveVault: text("live_vault").notNull().default("false"),
  attested: text("attested").notNull().default("false"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
