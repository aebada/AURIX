"use client";

import { useEffect, useMemo, useState } from "react";
import {
  demoPan,
  formatEur,
  newId,
  seedSpendState,
  SPEND_STORAGE_KEY,
  type SpendCard,
  type SpendState,
} from "@/lib/spend/model";

type Tab =
  | "overview"
  | "cards"
  | "expenses"
  | "bills"
  | "accounting"
  | "reports"
  | "procurement"
  | "travel";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "cards", label: "Cards" },
  { id: "expenses", label: "Expenses" },
  { id: "bills", label: "Bills" },
  { id: "accounting", label: "Accounting" },
  { id: "reports", label: "Reporting" },
  { id: "procurement", label: "Procurement" },
  { id: "travel", label: "Travel" },
];

function loadState(): SpendState {
  if (typeof window === "undefined") return seedSpendState();
  try {
    const raw = window.localStorage.getItem(SPEND_STORAGE_KEY);
    if (!raw) return seedSpendState();
    return JSON.parse(raw) as SpendState;
  } catch {
    return seedSpendState();
  }
}

export function SpendConsole() {
  const [tab, setTab] = useState<Tab>("overview");
  const [state, setState] = useState<SpendState>(seedSpendState);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);
  const [issueLabel, setIssueLabel] = useState("Vendor card");
  const [issueHolder, setIssueHolder] = useState("Finance desk");
  const [issueLimit, setIssueLimit] = useState("500");
  const [issueVendor, setIssueVendor] = useState("");
  const [issueSingle, setIssueSingle] = useState(false);
  const [purchaseCard, setPurchaseCard] = useState("card_ops");
  const [purchaseMerchant, setPurchaseMerchant] = useState("Office supplies");
  const [purchaseAmount, setPurchaseAmount] = useState("48");

  useEffect(() => {
    setState(loadState());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(SPEND_STORAGE_KEY, JSON.stringify(state));
  }, [ready, state]);

  function commit(next: SpendState, note: string) {
    setState({ ...next, activity: [note, ...next.activity].slice(0, 12) });
    setMessage(note);
  }

  const spendTotal = useMemo(
    () => state.transactions.reduce((sum, tx) => sum + tx.amountEur, 0),
    [state.transactions],
  );
  const exceptions = state.transactions.filter((tx) => tx.status !== "coded").length;

  function issueCard() {
    const limit = Number(issueLimit);
    if (!issueLabel.trim() || !Number.isFinite(limit) || limit <= 0) {
      setMessage("Enter a card name and a limit above zero.");
      return;
    }
    const last4 = String(Math.floor(1000 + Math.random() * 9000));
    const card: SpendCard = {
      id: newId("card"),
      label: issueLabel.trim(),
      holder: issueHolder.trim() || "Finance desk",
      kind: "virtual",
      last4,
      status: "active",
      limitEur: limit,
      spentEur: 0,
      vendorLock: issueVendor.trim(),
      singleUse: issueSingle,
      expires: "12/27",
    };
    commit(
      { ...state, cards: [card, ...state.cards] },
      `Issued practice virtual card ${card.label} · •••• ${last4}.`,
    );
  }

  function setCardStatus(id: string, status: SpendCard["status"]) {
    const cards = state.cards.map((card) => (card.id === id ? { ...card, status } : card));
    const card = cards.find((item) => item.id === id);
    commit({ ...state, cards }, `${card?.label ?? "Card"} is now ${status}.`);
  }

  function simulatePurchase() {
    const card = state.cards.find((item) => item.id === purchaseCard);
    const amount = Number(purchaseAmount);
    if (!card) {
      setMessage("Choose a card.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a purchase amount above zero.");
      return;
    }
    if (card.status !== "active") {
      setMessage(`${card.label} is ${card.status} and declined the purchase.`);
      return;
    }
    if (card.vendorLock && card.vendorLock.toLowerCase() !== purchaseMerchant.trim().toLowerCase()) {
      setMessage(`${card.label} is locked to ${card.vendorLock}. Purchase declined.`);
      return;
    }
    if (card.spentEur + amount > card.limitEur) {
      setMessage(`${card.label} would exceed its ${formatEur(card.limitEur)} limit.`);
      return;
    }
    const tx = {
      id: newId("tx"),
      cardId: card.id,
      merchant: purchaseMerchant.trim() || "Merchant",
      category: "Uncoded",
      amountEur: amount,
      vatEur: Math.round(amount * 0.19 * 100) / 119,
      status: "needs_receipt" as const,
      receipt: "",
      date: new Date().toISOString().slice(0, 10),
      note: "Practice authorisation",
    };
    const cards = state.cards.map((item) =>
      item.id === card.id
        ? {
            ...item,
            spentEur: item.spentEur + amount,
            status: item.singleUse ? ("cancelled" as const) : item.status,
          }
        : item,
    );
    commit(
      { ...state, cards, transactions: [tx, ...state.transactions] },
      `Practice purchase of ${formatEur(amount)} at ${tx.merchant} authorised on ${card.label}.`,
    );
  }

  function attachReceipt(id: string) {
    const transactions = state.transactions.map((tx) =>
      tx.id === id
        ? { ...tx, receipt: "receipt.pdf", status: tx.status === "exception" ? tx.status : ("ready" as const) }
        : tx,
    );
    commit({ ...state, transactions }, "Receipt matched to the transaction.");
  }

  function codeTx(id: string, category: string) {
    const transactions = state.transactions.map((tx) =>
      tx.id === id ? { ...tx, category, status: "coded" as const } : tx,
    );
    commit({ ...state, transactions }, `Transaction coded as ${category}.`);
  }

  function reviewExpense(id: string, status: "approved" | "rejected") {
    const expenses = state.expenses.map((item) => (item.id === id ? { ...item, status } : item));
    commit({ ...state, expenses }, `Expense ${status}.`);
  }

  function submitExpense() {
    const expenses = [
      {
        id: newId("ex"),
        employee: "You",
        merchant: "Local taxi",
        amountEur: 24.5,
        status: "submitted" as const,
        receipt: "taxi.pdf",
      },
      ...state.expenses,
    ];
    commit({ ...state, expenses }, "Expense submitted with receipt.");
  }

  function advanceBill(id: string) {
    const bills = state.bills.map((bill) => {
      if (bill.id !== id) return bill;
      if (bill.status === "inbox") return { ...bill, status: "approved" as const };
      if (bill.status === "approved") return { ...bill, status: "paid" as const };
      return bill;
    });
    const bill = bills.find((item) => item.id === id);
    commit(
      { ...state, bills },
      bill?.status === "paid"
        ? `${bill.vendor} marked paid in practice. No funds moved.`
        : `${bill?.vendor ?? "Bill"} approved for payment.`,
    );
  }

  function reviewRequest(id: string, status: "approved" | "declined") {
    const requests = state.requests.map((item) => (item.id === id ? { ...item, status } : item));
    let cards = state.cards;
    const request = requests.find((item) => item.id === id);
    if (status === "approved" && request) {
      cards = [
        {
          id: newId("card"),
          label: `PO · ${request.title}`,
          holder: request.requester,
          kind: "virtual",
          last4: String(Math.floor(1000 + Math.random() * 9000)),
          status: "active",
          limitEur: request.amountEur,
          spentEur: 0,
          vendorLock: "",
          singleUse: true,
          expires: "06/27",
        },
        ...cards,
      ];
    }
    commit(
      { ...state, requests, cards },
      status === "approved"
        ? `Purchase request approved and a single-use virtual card issued for ${request?.title}.`
        : "Purchase request declined.",
    );
  }

  function reviewTrip(id: string, status: "approved" | "declined") {
    const trip = state.trips.find((item) => item.id === id);
    if (status === "approved" && trip && trip.amountEur > 400) {
      setMessage("Trip exceeds the €400 practice travel policy and needs a revised request.");
      return;
    }
    const trips = state.trips.map((item) => (item.id === id ? { ...item, status } : item));
    commit({ ...state, trips }, `Travel request ${status}.`);
  }

  function reset() {
    const fresh = seedSpendState();
    setState(fresh);
    setRevealed(null);
    setMessage("Practice workspace reset.");
  }

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-[var(--color-line)] bg-[var(--color-surface)] shadow-[0_24px_60px_rgba(18,22,44,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] bg-navy px-5 py-4 text-white">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-light">AURIX Spend</p>
          <p className="mt-1 text-sm text-white/70">Practice finance workspace · no live cards</p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10"
        >
          Reset demo
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-[var(--color-line)] px-3 py-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === item.id ? "bg-navy text-white" : "text-muted hover:bg-[var(--color-paper)] hover:text-heading"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="p-5 sm:p-6">
        {message ? (
          <p className="mb-4 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-heading" role="status">
            {message}
          </p>
        ) : null}

        {tab === "overview" ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Stat label="Practice spend" value={formatEur(spendTotal)} />
            <Stat label="Open reviews" value={String(exceptions)} />
            <Stat label="Active cards" value={String(state.cards.filter((c) => c.status === "active").length)} />
            <div className="md:col-span-3">
              <h3 className="text-sm font-bold text-heading">Recent activity</h3>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {state.activity.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {tab === "cards" ? (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-3">
              {state.cards.map((card) => (
                <article key={card.id} className="rounded-2xl border border-[var(--color-line)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-gold-dark">
                        {card.kind} · {card.status}
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-heading">{card.label}</h3>
                      <p className="text-sm text-muted">{card.holder}</p>
                    </div>
                    <p className="font-mono text-sm text-heading">•••• {card.last4}</p>
                  </div>
                  <p className="mt-3 text-sm text-muted">
                    {formatEur(card.spentEur)} of {formatEur(card.limitEur)}
                    {card.vendorLock ? ` · locked to ${card.vendorLock}` : ""}
                    {card.singleUse ? " · single use" : ""}
                  </p>
                  {revealed === card.id ? (
                    <p className="mt-2 font-mono text-sm text-heading">
                      DEMO {demoPan(card.last4)} · {card.expires} · CVV 000
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Action onClick={() => setRevealed(revealed === card.id ? null : card.id)}>
                      {revealed === card.id ? "Hide details" : "Show demo details"}
                    </Action>
                    {card.status === "active" ? (
                      <Action onClick={() => setCardStatus(card.id, "frozen")}>Freeze</Action>
                    ) : null}
                    {card.status === "frozen" ? (
                      <Action onClick={() => setCardStatus(card.id, "active")}>Unfreeze</Action>
                    ) : null}
                    {card.status !== "cancelled" ? (
                      <Action onClick={() => setCardStatus(card.id, "cancelled")}>Cancel</Action>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
            <div className="space-y-5">
              <form
                className="rounded-2xl border border-[var(--color-line)] p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  issueCard();
                }}
              >
                <h3 className="font-bold text-heading">Issue a virtual card</h3>
                <Field label="Card name" value={issueLabel} onChange={setIssueLabel} />
                <Field label="Cardholder" value={issueHolder} onChange={setIssueHolder} />
                <Field label="Monthly limit EUR" value={issueLimit} onChange={setIssueLimit} />
                <Field label="Vendor lock (optional)" value={issueVendor} onChange={setIssueVendor} />
                <label className="mt-3 flex items-center gap-2 text-sm text-heading">
                  <input type="checkbox" checked={issueSingle} onChange={(e) => setIssueSingle(e.target.checked)} />
                  Single-use card
                </label>
                <button type="submit" className="mt-4 rounded-full bg-navy px-4 py-2 text-sm font-bold text-white">
                  Create virtual card
                </button>
              </form>
              <form
                className="rounded-2xl border border-[var(--color-line)] p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  simulatePurchase();
                }}
              >
                <h3 className="font-bold text-heading">Simulate a purchase</h3>
                <label className="mt-3 block text-sm font-semibold text-heading">
                  Card
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={purchaseCard}
                    onChange={(e) => setPurchaseCard(e.target.value)}
                  >
                    {state.cards.map((card) => (
                      <option key={card.id} value={card.id}>
                        {card.label} · •••• {card.last4}
                      </option>
                    ))}
                  </select>
                </label>
                <Field label="Merchant" value={purchaseMerchant} onChange={setPurchaseMerchant} />
                <Field label="Amount EUR" value={purchaseAmount} onChange={setPurchaseAmount} />
                <button type="submit" className="mt-4 rounded-full bg-navy px-4 py-2 text-sm font-bold text-white">
                  Authorise practice purchase
                </button>
              </form>
            </div>
          </div>
        ) : null}

        {tab === "expenses" ? (
          <div>
            <button
              type="button"
              onClick={submitExpense}
              className="rounded-full bg-navy px-4 py-2 text-sm font-bold text-white"
            >
              Submit a sample expense
            </button>
            <ul className="mt-4 space-y-3">
              {state.expenses.map((expense) => (
                <li key={expense.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] p-4">
                  <div>
                    <p className="font-bold text-heading">{expense.merchant}</p>
                    <p className="text-sm text-muted">
                      {expense.employee} · {formatEur(expense.amountEur)} · {expense.status}
                    </p>
                  </div>
                  {expense.status === "submitted" ? (
                    <div className="flex gap-2">
                      <Action onClick={() => reviewExpense(expense.id, "approved")}>Approve</Action>
                      <Action onClick={() => reviewExpense(expense.id, "rejected")}>Reject</Action>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {tab === "bills" ? (
          <ul className="space-y-3">
            {state.bills.map((bill) => (
              <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] p-4">
                <div>
                  <p className="font-bold text-heading">{bill.vendor}</p>
                  <p className="text-sm text-muted">
                    {formatEur(bill.amountEur)} · due {bill.due} · {bill.status}
                  </p>
                </div>
                {bill.status !== "paid" ? (
                  <Action onClick={() => advanceBill(bill.id)}>
                    {bill.status === "inbox" ? "Approve bill" : "Mark paid in practice"}
                  </Action>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {tab === "accounting" ? (
          <ul className="space-y-3">
            {state.transactions.map((tx) => (
              <li key={tx.id} className="rounded-2xl border border-[var(--color-line)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-heading">{tx.merchant}</p>
                    <p className="text-sm text-muted">
                      {formatEur(tx.amountEur)} · VAT {formatEur(tx.vatEur)} · {tx.category} · {tx.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!tx.receipt ? <Action onClick={() => attachReceipt(tx.id)}>Match receipt</Action> : null}
                    {tx.status !== "coded" ? (
                      <>
                        <Action onClick={() => codeTx(tx.id, "Travel")}>Code travel</Action>
                        <Action onClick={() => codeTx(tx.id, "Software")}>Code software</Action>
                        <Action onClick={() => codeTx(tx.id, "Marketing")}>Code marketing</Action>
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {tab === "reports" ? (
          <Report state={state} />
        ) : null}

        {tab === "procurement" ? (
          <ul className="space-y-3">
            {state.requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] p-4">
                <div>
                  <p className="font-bold text-heading">{request.title}</p>
                  <p className="text-sm text-muted">
                    {request.requester} · {formatEur(request.amountEur)} · {request.status}
                  </p>
                </div>
                {request.status === "pending" ? (
                  <div className="flex gap-2">
                    <Action onClick={() => reviewRequest(request.id, "approved")}>Approve and issue card</Action>
                    <Action onClick={() => reviewRequest(request.id, "declined")}>Decline</Action>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {tab === "travel" ? (
          <ul className="space-y-3">
            {state.trips.map((trip) => (
              <li key={trip.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] p-4">
                <div>
                  <p className="font-bold text-heading">{trip.destination}</p>
                  <p className="text-sm text-muted">
                    {trip.traveler} · {formatEur(trip.amountEur)} · policy cap €400 · {trip.status}
                  </p>
                </div>
                {trip.status === "pending" ? (
                  <div className="flex gap-2">
                    <Action onClick={() => reviewTrip(trip.id, "approved")}>Approve trip</Action>
                    <Action onClick={() => reviewTrip(trip.id, "declined")}>Decline</Action>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl text-heading">{value}</p>
    </div>
  );
}

function Action({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-bold text-heading hover:border-gold"
    >
      {children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mt-3 block text-sm font-semibold text-heading">
      {label}
      <input
        className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 font-normal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Report({ state }: { state: SpendState }) {
  const byCategory = new Map<string, number>();
  for (const tx of state.transactions) {
    byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + tx.amountEur);
  }
  const rows = [...byCategory.entries()];
  const max = Math.max(...rows.map(([, value]) => value), 1);
  return (
    <div className="space-y-4">
      {rows.map(([category, value]) => (
        <div key={category}>
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-heading">{category}</span>
            <span className="text-muted">{formatEur(value)}</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-[var(--color-paper)]">
            <div className="h-2 rounded-full bg-gold" style={{ width: `${(value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
