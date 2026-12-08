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
`;

let pgliteInstance: PGlite | null = null;
let pgPoolInstance: pg.Pool | null = null;
let ormDbInstance: any = null;

export async function getDbClient() {
  if (ormDbInstance) {
    return ormDbInstance;
  }

  if (process.env.DATABASE_URL) {
    const { Pool } = pg;
    const isLocalDb =
      process.env.DATABASE_URL.includes("localhost") ||
      process.env.DATABASE_URL.includes("127.0.0.1");
    pgPoolInstance = new Pool({
      connectionString: process.env.DATABASE_URL,
      ...(isLocalDb || process.env.PGSSLMODE === "disable"
        ? {}
        : { ssl: { rejectUnauthorized: false } }),
    });
    await pgPoolInstance.query(DDL);
    ormDbInstance = drizzleNodePg(pgPoolInstance, { schema });
  } else {
    pgliteInstance = new PGlite();
    await pgliteInstance.exec(DDL);
    ormDbInstance = drizzlePglite(pgliteInstance, { schema });
  }

  return ormDbInstance;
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
    `);
  } else if (pgPoolInstance) {
    await pgPoolInstance.query(`
      DELETE FROM ledger_entries;
      DELETE FROM journal_transactions;
      DELETE FROM accounts;
      DELETE FROM users;
      DELETE FROM inquiries;
    `);
  }
}
