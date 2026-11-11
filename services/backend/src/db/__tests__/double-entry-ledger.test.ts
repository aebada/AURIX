import { describe, it, expect, beforeEach } from "vitest";
import {
  gramsToBpc,
  bpcToGrams,
  fiatToCents,
  centsToFiat,
  recordDoubleEntryJournal,
  getAccountAtomicBalance,
  createAccount,
  resetLedgerForTesting,
} from "../ledger-service.js";

describe("Double-entry atomic BPC ledger (ADR-004, RISK-03)", () => {
  beforeEach(async () => {
    await resetLedgerForTesting();
  });

  it("converts grams to integer BPC (1 BPC = 0.0001g) without IEEE-754 float drift", () => {
    expect(gramsToBpc(0.1 + 0.2)).toBe(3000n);
    expect(bpcToGrams(3000n)).toBe(0.3);
    expect(gramsToBpc(1.0)).toBe(10_000n);
    expect(bpcToGrams(10_000n)).toBe(1.0);
  });

  it("converts fiat dollars to integer cents", () => {
    expect(fiatToCents(19.99)).toBe(1999n);
    expect(centsToFiat(1999n)).toBe(19.99);
    expect(fiatToCents(0.05 + 0.01)).toBe(6n);
  });

  it("rejects unbalanced journal entries where sum(DEBIT) !== sum(CREDIT)", async () => {
    await expect(
      recordDoubleEntryJournal({
        idempotencyKey: "idem_unbalanced_1",
        txnType: "p2p_transfer",
        asset: "GOLD",
        entries: [
          { accountId: "acc_sender", direction: "DEBIT", amountAtomic: 10_000n },
          { accountId: "acc_receiver", direction: "CREDIT", amountAtomic: 9_999n },
        ],
      }),
    ).rejects.toThrow(/Double-entry invariant violation/);
  });

  it("executes balanced atomic journal entries and enforces balance limits", async () => {
    const sender = await createAccount({
      ownerUserId: "usr_alice",
      accountType: "user_wallet",
      asset: "GOLD",
      initialBalanceAtomic: 20_000n, // 2.0000 grams
    });

    const receiver = await createAccount({
      ownerUserId: "usr_bob",
      accountType: "user_wallet",
      asset: "GOLD",
      initialBalanceAtomic: 0n,
    });

    const journal = await recordDoubleEntryJournal({
      idempotencyKey: "idem_tx_001",
      txnType: "p2p_transfer",
      asset: "GOLD",
      entries: [
        { accountId: sender.id, direction: "DEBIT", amountAtomic: 5_000n },
        { accountId: receiver.id, direction: "CREDIT", amountAtomic: 5_000n },
      ],
    });

    expect(journal.status).toBe("settled");

    const senderBal = await getAccountAtomicBalance(sender.id);
    const receiverBal = await getAccountAtomicBalance(receiver.id);

    expect(senderBal.availableBalanceAtomic).toBe(15_000n);
    expect(receiverBal.availableBalanceAtomic).toBe(5_000n);
  });

  it("rejects debit when available balance is insufficient", async () => {
    const poorAccount = await createAccount({
      ownerUserId: "usr_charlie",
      accountType: "user_wallet",
      asset: "GOLD",
      initialBalanceAtomic: 1_000n, // 0.1g
    });

    const vault = await createAccount({
      ownerUserId: "system",
      accountType: "system_omnibus",
      asset: "GOLD",
      initialBalanceAtomic: 1_000_000n,
    });

    await expect(
      recordDoubleEntryJournal({
        idempotencyKey: "idem_insufficient_1",
        txnType: "p2p_transfer",
        asset: "GOLD",
        entries: [
          { accountId: poorAccount.id, direction: "DEBIT", amountAtomic: 5_000n },
          { accountId: vault.id, direction: "CREDIT", amountAtomic: 5_000n },
        ],
      }),
    ).rejects.toThrow(/Insufficient available balance/);
  });

  it("is idempotent: repeating the same idempotency key returns the settled journal without re-debiting", async () => {
    const accA = await createAccount({
      ownerUserId: "usr_dave",
      accountType: "user_wallet",
      asset: "FIAT",
      initialBalanceAtomic: 10_000n, // $100.00
    });

    const accB = await createAccount({
      ownerUserId: "usr_emma",
      accountType: "user_wallet",
      asset: "FIAT",
      initialBalanceAtomic: 0n,
    });

    const payload = {
      idempotencyKey: "idem_repeatable_key",
      txnType: "p2p_transfer" as const,
      asset: "FIAT" as const,
      entries: [
        { accountId: accA.id, direction: "DEBIT" as const, amountAtomic: 2_500n },
        { accountId: accB.id, direction: "CREDIT" as const, amountAtomic: 2_500n },
      ],
    };

    const run1 = await recordDoubleEntryJournal(payload);
    const run2 = await recordDoubleEntryJournal(payload);

    expect(run1.id).toBe(run2.id);
    expect(run2.status).toBe("settled");

    const balA = await getAccountAtomicBalance(accA.id);
    const balB = await getAccountAtomicBalance(accB.id);

    // Debited only once: 10,000 - 2,500 = 7,500
    expect(balA.availableBalanceAtomic).toBe(7_500n);
    expect(balB.availableBalanceAtomic).toBe(2_500n);
  });
});
