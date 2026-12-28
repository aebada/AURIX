import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

const DDL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  kyc_status TEXT NOT NULL DEFAULT 'unverified',
  tax_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'user_wallet',
  asset TEXT NOT NULL,
  available_balance_atomic BIGINT NOT NULL DEFAULT 0,
  locked_balance_atomic BIGINT NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS journal_transactions (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE,
  txn_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'settled',
  asset TEXT NOT NULL,
  quote_id TEXT,
  partner_reference TEXT,
  ai_fraud_score NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  journal_id TEXT NOT NULL REFERENCES journal_transactions(id),
  account_id TEXT NOT NULL REFERENCES accounts(id),
  direction TEXT NOT NULL,
  amount_atomic BIGINT NOT NULL,
  running_balance_atomic BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS metal_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  metal TEXT NOT NULL,
  grams NUMERIC NOT NULL,
  fiat_amount NUMERIC NOT NULL,
  fiat_currency TEXT NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'quoted',
  quote_id TEXT,
  custody_allocation_id TEXT,
  live_mint TEXT NOT NULL DEFAULT 'false',
  practice TEXT NOT NULL DEFAULT 'true',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reserve_ledger_entries (
  id TEXT PRIMARY KEY,
  as_of TIMESTAMPTZ NOT NULL,
  gold_grams NUMERIC NOT NULL DEFAULT 0,
  silver_grams NUMERIC NOT NULL DEFAULT 0,
  purity NUMERIC,
  vault_ref TEXT,
  source TEXT NOT NULL DEFAULT 'practice_stub',
  live_vault TEXT NOT NULL DEFAULT 'false',
  attested TEXT NOT NULL DEFAULT 'false',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS price_quotes (
  quote_id TEXT PRIMARY KEY,
  asset TEXT NOT NULL,
  side TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EUR',
  price_per_gram NUMERIC NOT NULL,
  spread_pct NUMERIC NOT NULL,
  source TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS psp_events (
  event_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'stripe',
  event_type TEXT NOT NULL,
  user_id TEXT,
  amount_cents BIGINT NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'processed',
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  previous_value TEXT,
  new_value TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kyc_events (
  digest TEXT PRIMARY KEY,
  applicant_id TEXT NOT NULL,
  external_user_id TEXT NOT NULL,
  review_answer TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

let pgliteInstance: PGlite | null = null;
let pgPoolInstance: pg.Pool | null = null;
let ormDbInstance: any = null;
let initPromise: Promise<any> | null = null;

export async function getDbClient() {
  if (ormDbInstance) {
    return ormDbInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    if (process.env.DATABASE_URL) {
      const { Pool } = pg;
      const isLocalDb =
        process.env.DATABASE_URL.includes("localhost") ||
        process.env.DATABASE_URL.includes("127.0.0.1");
      const rejectUnauthorized =
        process.env.PGSSL_REJECT_UNAUTHORIZED === "false" ? false : true;
      pgPoolInstance = new Pool({
        connectionString: process.env.DATABASE_URL,
        ...(isLocalDb || process.env.PGSSLMODE === "disable"
          ? {}
          : {
              ssl: {
                rejectUnauthorized,
                ...(process.env.PGSSL_CA_CERT ? { ca: process.env.PGSSL_CA_CERT } : {}),
              },
            }),
      });
      await pgPoolInstance.query(DDL);
      ormDbInstance = drizzleNodePg(pgPoolInstance, { schema });
    } else {
      pgliteInstance = new PGlite();
      await pgliteInstance.exec(DDL);
      ormDbInstance = drizzlePglite(pgliteInstance, { schema });
    }

    return ormDbInstance;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export async function resetDatabaseTables() {
  const db = await getDbClient();
  if (pgliteInstance) {
    await pgliteInstance.exec(`
      DELETE FROM ledger_entries;
      DELETE FROM journal_transactions;
      DELETE FROM accounts;
      DELETE FROM users;
      DELETE FROM inquiries;
      DELETE FROM metal_orders;
      DELETE FROM reserve_ledger_entries;
      DELETE FROM price_quotes;
      DELETE FROM psp_events;
      DELETE FROM admin_audit_logs;
      DELETE FROM kyc_events;
    `);
  } else if (pgPoolInstance) {
    await pgPoolInstance.query(`
      DELETE FROM ledger_entries;
      DELETE FROM journal_transactions;
      DELETE FROM accounts;
      DELETE FROM users;
      DELETE FROM inquiries;
      DELETE FROM metal_orders;
      DELETE FROM reserve_ledger_entries;
      DELETE FROM price_quotes;
      DELETE FROM psp_events;
      DELETE FROM admin_audit_logs;
      DELETE FROM kyc_events;
    `);
  }
}
