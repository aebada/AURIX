import { eq } from "drizzle-orm";
import { getDbClient, resetDatabaseTables } from "./client.js";
import { accounts, journalTransactions, ledgerEntries } from "./schema.js";

export const BPC_PER_GRAM = 10_000n; // 1 BPC = 0.0001g
export const CENTS_PER_UNIT = 100n; // 1 Cent = $0.01

export function gramsToBpc(grams: number): bigint {
  return BigInt(Math.round(grams * 10_000));
}

export function bpcToGrams(bpc: bigint): number {
  return Number(bpc) / 10_000;
}

export function fiatToCents(amount: number): bigint {
  return BigInt(Math.round(amount * 100));
}

export function centsToFiat(cents: bigint): number {
  return Number(cents) / 100;
}

export interface JournalEntryInput {
  accountId: string;
  direction: "DEBIT" | "CREDIT";
  amountAtomic: bigint;
}

export interface JournalInput {
  idempotencyKey?: string;
  txnType: string;
  asset: string;
  quoteId?: string;
  partnerReference?: string;
  aiFraudScore?: number;
  entries: JournalEntryInput[];
}

export interface AccountRecord {
  id: string;
  ownerUserId: string;
  accountType: string;
  asset: string;
  availableBalanceAtomic: bigint;
  lockedBalanceAtomic: bigint;
  version: number;
}

let idSeq = 1000;
function nextId(prefix: string): string {
  idSeq += 1;
  return `${prefix}_${Date.now()}_${idSeq}`;
}

export async function createAccount(params: {
  id?: string;
  ownerUserId: string;
  accountType?: string;
  asset: string;
  initialBalanceAtomic?: bigint;
}): Promise<AccountRecord> {
  const db = await getDbClient();
  const id = params.id ?? nextId("acc");
  const record = {
    id,
    ownerUserId: params.ownerUserId,
    accountType: params.accountType ?? "user_wallet",
    asset: params.asset,
    availableBalanceAtomic: params.initialBalanceAtomic ?? 0n,
    lockedBalanceAtomic: 0n,
    version: 1,
  };

  await db.insert(accounts).values(record);
  return record;
}

export async function getAccountAtomicBalance(accountId: string) {
  const db = await getDbClient();
  const rows = await db.select().from(accounts).where(eq(accounts.id, accountId));
  if (!rows || rows.length === 0) {
    throw new Error(`Account not found: ${accountId}`);
  }
  return rows[0];
}

export async function getOrCreateUserAccount(userId: string, asset: string): Promise<AccountRecord> {
  const db = await getDbClient();
  const rows = await db
    .select()
    .from(accounts)
    .where(eq(accounts.ownerUserId, userId));

  const match = rows.find((r: any) => r.asset === asset);
  if (match) {
    return match;
  }

  return createAccount({
    ownerUserId: userId,
    asset,
    accountType: "user_wallet",
    initialBalanceAtomic: 0n,
  });
}

export async function getOrCreateSystemAccount(
  accountType: "system_omnibus" | "fee_revenue",
  asset: string,
  initialLiquidityAtomic = 1_000_000_000_000n,
): Promise<AccountRecord> {
  const id = `sys_${accountType}_${asset.toLowerCase()}`;
  const db = await getDbClient();
  const rows = await db.select().from(accounts).where(eq(accounts.id, id));
  if (rows && rows.length > 0) {
    return rows[0];
  }
  return createAccount({
    id,
    ownerUserId: "system",
    accountType,
    asset,
    initialBalanceAtomic: accountType === "system_omnibus" ? initialLiquidityAtomic : 0n,
  });
}

/**
 * Ensures a user's PostgreSQL ledger account exists and has at least `minBalanceAtomic`
 * synced when transitioning legacy mock-db seeded balances in tests/staging.
 */
export async function syncUserAccountBalance(
  userId: string,
  asset: string,
  expectedBalanceAtomic: bigint,
): Promise<AccountRecord> {
  const acc = await getOrCreateUserAccount(userId, asset);
  if (acc.availableBalanceAtomic === expectedBalanceAtomic) {
    return acc;
  }
  const db = await getDbClient();
  await db
    .update(accounts)
    .set({
      availableBalanceAtomic: expectedBalanceAtomic,
      version: acc.version + 1,
      updatedAt: new Date(),
    })
    .where(eq(accounts.id, acc.id));
  return {
    ...acc,
    availableBalanceAtomic: expectedBalanceAtomic,
    version: acc.version + 1,
  };
}

export async function getJournalByIdempotencyKey(idempotencyKey: string) {
  const db = await getDbClient();
  const existing = await db
    .select()
    .from(journalTransactions)
    .where(eq(journalTransactions.idempotencyKey, idempotencyKey));
  return existing && existing.length > 0 ? existing[0] : null;
}

export async function recordDoubleEntryJournal(input: JournalInput) {
  const db = await getDbClient();

  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existing = await db
      .select()
      .from(journalTransactions)
      .where(eq(journalTransactions.idempotencyKey, input.idempotencyKey));

    if (existing && existing.length > 0) {
      return existing[0];
    }
  }

  // 2. Validate double-entry invariant: sum(DEBIT) == sum(CREDIT)
  let sumDebit = 0n;
  let sumCredit = 0n;

  for (const entry of input.entries) {
    if (entry.amountAtomic <= 0n) {
      throw new Error(`Entry amount must be positive, got ${entry.amountAtomic}`);
    }
    if (entry.direction === "DEBIT") {
      sumDebit += entry.amountAtomic;
    } else if (entry.direction === "CREDIT") {
      sumCredit += entry.amountAtomic;
    } else {
      throw new Error(`Invalid entry direction: ${(entry as any).direction}`);
    }
  }

  if (sumDebit !== sumCredit) {
    throw new Error(
      `Double-entry invariant violation: sum(DEBIT)=${sumDebit} !== sum(CREDIT)=${sumCredit}`,
    );
  }

  // 3. Check account existence and balance sufficiency for DEBITs
  const accountDeltas = new Map<string, { current: AccountRecord; delta: bigint }>();

  for (const entry of input.entries) {
    let accInfo = accountDeltas.get(entry.accountId);
    if (!accInfo) {
      const acc = await getAccountAtomicBalance(entry.accountId);
      accInfo = { current: acc, delta: 0n };
      accountDeltas.set(entry.accountId, accInfo);
    }

    if (entry.direction === "DEBIT") {
      accInfo.delta -= entry.amountAtomic;
    } else {
      accInfo.delta += entry.amountAtomic;
    }
  }

  for (const [accId, { current, delta }] of accountDeltas.entries()) {
    const newBal = current.availableBalanceAtomic + delta;
    if (newBal < 0n) {
      throw new Error(
        `Insufficient available balance for account ${accId}: required ${-delta}, available ${current.availableBalanceAtomic}`,
      );
    }
  }

  // 4. Record journal transaction
  const journalId = nextId("jnl");
  const now = new Date();

  await db.insert(journalTransactions).values({
    id: journalId,
    idempotencyKey: input.idempotencyKey ?? null,
    txnType: input.txnType,
    status: "settled",
    asset: input.asset,
    quoteId: input.quoteId ?? null,
    partnerReference: input.partnerReference ?? null,
    aiFraudScore: input.aiFraudScore !== undefined ? String(input.aiFraudScore) : null,
    createdAt: now,
    settledAt: now,
  });

  // 5. Update accounts and record ledger entries
  for (const entry of input.entries) {
    const accInfo = accountDeltas.get(entry.accountId)!;
    const previous = accInfo.current.availableBalanceAtomic;
    const newBal =
      entry.direction === "DEBIT"
        ? previous - entry.amountAtomic
        : previous + entry.amountAtomic;

    accInfo.current.availableBalanceAtomic = newBal;

    await db.insert(ledgerEntries).values({
      id: nextId("ent"),
      journalId,
      accountId: entry.accountId,
      direction: entry.direction,
      amountAtomic: entry.amountAtomic,
      runningBalanceAtomic: newBal,
      createdAt: now,
    });

    await db
      .update(accounts)
      .set({
        availableBalanceAtomic: newBal,
        version: accInfo.current.version + 1,
        updatedAt: now,
      })
      .where(eq(accounts.id, entry.accountId));
  }

  return {
    id: journalId,
    idempotencyKey: input.idempotencyKey,
    txnType: input.txnType,
    status: "settled",
    asset: input.asset,
    createdAt: now,
    settledAt: now,
  };
}

export async function resetLedgerForTesting() {
  await resetDatabaseTables();
}
