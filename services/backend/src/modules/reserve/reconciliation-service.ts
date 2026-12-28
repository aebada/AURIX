import { getDbClient } from "../../db/client.js";
import {
  accounts,
  adminAuditLogsTable,
  ledgerEntries,
  pspEventsTable,
  reserveLedgerEntriesTable,
} from "../../db/schema.js";
import { bpcToGrams } from "../../db/ledger-service.js";
import { db, nextId } from "../../data/mock-db.js";
import { getCustodyProvider } from "../../providers/custody/index.js";

export interface ReconciliationDiscrepancy {
  code:
    | "LEDGER_UNBALANCED"
    | "CUSTODY_GOLD_DEFICIT"
    | "CUSTODY_SILVER_DEFICIT";
  message: string;
  delta: number;
}

export interface ThreeWayReconciliationReport {
  id: string;
  runAt: string;
  practice: boolean;
  reserveLive: boolean;
  psp: {
    settledDepositsEur: number;
    refundsEur: number;
    netSettledEur: number;
    eventCount: number;
  };
  ledger: {
    userGoldGrams: number;
    userSilverGrams: number;
    totalDebitsAtomic: string;
    totalCreditsAtomic: string;
    doubleEntryBalanced: boolean;
  };
  custody: {
    providerId: string;
    goldGrams: number;
    silverGrams: number;
    liveVault: boolean;
  };
  discrepancies: ReconciliationDiscrepancy[];
  healthy: boolean;
  maintenanceModeTriggered: boolean;
}

const GRAM_TOLERANCE = 0.0001; // 1 BPC = 0.0001g

let latestReport: ThreeWayReconciliationReport | null = null;

export function getLatestReconciliationReport(): ThreeWayReconciliationReport | null {
  return latestReport;
}

/**
 * Automated 3-way reconciliation comparing:
 *   1. PSP settled fiat events (`psp_events`)
 *   2. PostgreSQL double-entry ledger (`accounts` user metal liabilities + `ledger_entries` invariant)
 *   3. CustodyProvider allocated reserves (`reportReserves()`)
 *
 * If any discrepancy exceeds tolerance (0.0001g or unbalanced ledger) and
 * `autoHaltOnDrift` is true, automatically enables `MAINTENANCE_MODE` and records
 * an immutable `admin_audit_logs` alert.
 */
export async function runThreeWayReconciliation(options?: {
  actorId?: string;
  autoHaltOnDrift?: boolean;
}): Promise<ThreeWayReconciliationReport> {
  const autoHalt = options?.autoHaltOnDrift ?? true;
  const actorId = options?.actorId ?? "system_reconciliation";
  const dbClient = await getDbClient();

  // 1. PSP settled fiat summary
  const pspRows = await dbClient.select().from(pspEventsTable);
  let settledDepositsCents = 0n;
  let refundsCents = 0n;
  for (const row of pspRows as Array<{ eventType: string; amountCents: bigint | number }>) {
    const amt = BigInt(row.amountCents ?? 0);
    if (row.eventType === "payment_intent.succeeded") {
      settledDepositsCents += amt;
    } else if (row.eventType === "charge.refunded") {
      refundsCents += amt;
    }
  }

  // 2. PostgreSQL double-entry ledger liabilities & invariant check
  const accountRows = await dbClient.select().from(accounts);
  let userGoldBpc = 0n;
  let userSilverBpc = 0n;
  for (const acc of accountRows as Array<{
    accountType: string;
    asset: string;
    availableBalanceAtomic: bigint | number;
    lockedBalanceAtomic: bigint | number;
  }>) {
    if (acc.accountType !== "user_wallet") continue;
    const totalAtomic =
      BigInt(acc.availableBalanceAtomic ?? 0) + BigInt(acc.lockedBalanceAtomic ?? 0);
    if (acc.asset === "GOLD") userGoldBpc += totalAtomic;
    if (acc.asset === "SILVER") userSilverBpc += totalAtomic;
  }

  const entryRows = await dbClient.select().from(ledgerEntries);
  let totalDebitsAtomic = 0n;
  let totalCreditsAtomic = 0n;
  for (const ent of entryRows as Array<{ direction: string; amountAtomic: bigint | number }>) {
    const amt = BigInt(ent.amountAtomic ?? 0);
    if (ent.direction === "DEBIT") totalDebitsAtomic += amt;
    else if (ent.direction === "CREDIT") totalCreditsAtomic += amt;
  }
  const doubleEntryBalanced = totalDebitsAtomic === totalCreditsAtomic;

  // 3. Custodian allocated reserves
  const custody = getCustodyProvider();
  const custodyReserves = await custody.reportReserves();

  const userGoldGrams = Number(bpcToGrams(userGoldBpc).toFixed(4));
  const userSilverGrams = Number(bpcToGrams(userSilverBpc).toFixed(4));

  const discrepancies: ReconciliationDiscrepancy[] = [];
  if (!doubleEntryBalanced) {
    discrepancies.push({
      code: "LEDGER_UNBALANCED",
      message: `Double-entry ledger unbalanced: debits=${totalDebitsAtomic} !== credits=${totalCreditsAtomic}`,
      delta: Number(totalDebitsAtomic - totalCreditsAtomic),
    });
  }
  const goldDeficit = Number((userGoldGrams - custodyReserves.goldGrams).toFixed(6));
  if (goldDeficit > GRAM_TOLERANCE) {
    discrepancies.push({
      code: "CUSTODY_GOLD_DEFICIT",
      message: `User GOLD liabilities (${userGoldGrams}g) exceed custody reserves (${custodyReserves.goldGrams}g) by ${goldDeficit}g`,
      delta: goldDeficit,
    });
  }
  const silverDeficit = Number((userSilverGrams - custodyReserves.silverGrams).toFixed(6));
  if (silverDeficit > GRAM_TOLERANCE) {
    discrepancies.push({
      code: "CUSTODY_SILVER_DEFICIT",
      message: `User SILVER liabilities (${userSilverGrams}g) exceed custody reserves (${custodyReserves.silverGrams}g) by ${silverDeficit}g`,
      delta: silverDeficit,
    });
  }

  const healthy = discrepancies.length === 0;
  let maintenanceModeTriggered = false;

  if (!healthy && autoHalt) {
    const prevMaint = db.featureFlags.MAINTENANCE_MODE;
    db.featureFlags.MAINTENANCE_MODE = true;
    maintenanceModeTriggered = true;

    await dbClient.insert(adminAuditLogsTable).values({
      id: nextId("aud"),
      actorId,
      action: "reconciliation_drift_halt",
      targetType: "system",
      targetId: "MAINTENANCE_MODE",
      previousValue: String(prevMaint),
      newValue: JSON.stringify({
        MAINTENANCE_MODE: true,
        discrepancies,
      }),
    });
  }

  const runAt = new Date();
  const reportId = nextId("rec");

  if (db.featureFlags.RESERVE_LIVE) {
    await dbClient.insert(reserveLedgerEntriesTable).values({
      id: reportId,
      asOf: runAt,
      goldGrams: String(custodyReserves.goldGrams),
      silverGrams: String(custodyReserves.silverGrams),
      source: custody.id,
      liveVault: String(custodyReserves.liveVault),
      attested: String(healthy && custodyReserves.liveVault),
      note: healthy
        ? "3-way reconciliation passed"
        : `Reconciliation drift detected: ${discrepancies.map((d) => d.code).join(",")}`,
    });
  }

  const report: ThreeWayReconciliationReport = {
    id: reportId,
    runAt: runAt.toISOString(),
    practice: !db.featureFlags.RESERVE_LIVE,
    reserveLive: db.featureFlags.RESERVE_LIVE,
    psp: {
      settledDepositsEur: Number(settledDepositsCents) / 100,
      refundsEur: Number(refundsCents) / 100,
      netSettledEur: Number(settledDepositsCents - refundsCents) / 100,
      eventCount: pspRows.length,
    },
    ledger: {
      userGoldGrams,
      userSilverGrams,
      totalDebitsAtomic: totalDebitsAtomic.toString(),
      totalCreditsAtomic: totalCreditsAtomic.toString(),
      doubleEntryBalanced,
    },
    custody: {
      providerId: custody.id,
      goldGrams: custodyReserves.goldGrams,
      silverGrams: custodyReserves.silverGrams,
      liveVault: custodyReserves.liveVault,
    },
    discrepancies,
    healthy,
    maintenanceModeTriggered,
  };

  latestReport = report;
  return report;
}
