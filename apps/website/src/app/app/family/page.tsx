"use client";

import Link from "next/link";
import { useState } from "react";
import { AppPage } from "@/components/app/AppShell";
import {
  DataTable,
  Field,
  Notice,
  Panel,
  PrimaryButton,
  SecondaryButton,
  inputClass,
} from "@/components/app/chrome";
import { formatEur, formatGrams, usePractice } from "@/lib/app/practice-store";
import { PRACTICE_PRICES } from "@/lib/app/types";

const BPC_GRAMS = 0.0001;

export default function FamilyPage() {
  const {
    state,
    setActiveWallet,
    addKidsWallet,
    requestKidsSpend,
    resolveKidsSpend,
    practiceEnabled,
    activeWallet,
    walletTotal,
    kidsCoinPlans,
    subscribeKidsCoins,
    setKidsCoinPlanStatus,
    contributeKidsCoins,
    collectKidsCoins,
  } = usePractice();

  const kidsWallets = state.wallets.filter((w) => w.kind === "kids");
  const [childName, setChildName] = useState("");
  const [spendAmount, setSpendAmount] = useState("20");
  const [spendLabel, setSpendLabel] = useState("School lunch");
  const [planChildId, setPlanChildId] = useState("");
  const [monthlyBpc, setMonthlyBpc] = useState("1000");
  const [planNote, setPlanNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const allPending = kidsWallets.flatMap((w) =>
    (w.pendingApprovals ?? [])
      .filter((a) => a.status === "pending")
      .map((a) => ({ wallet: w, approval: a })),
  );

  const estMonthlyEur = (() => {
    const bpc = Number(monthlyBpc) || 0;
    return Number((bpc * BPC_GRAMS * PRACTICE_PRICES.goldEurPerGram).toFixed(2));
  })();

  function addChild() {
    setMsg(null);
    setErr(null);
    const error = addKidsWallet(childName);
    if (error) setErr(error);
    else {
      setMsg(`Created kids wallet for ${childName}`);
      setChildName("");
    }
  }

  function requestSpend() {
    setMsg(null);
    setErr(null);
    if (activeWallet.kind !== "kids") {
      setErr("Switch to a Kids wallet in the sidebar first");
      return;
    }
    const error = requestKidsSpend(Number(spendAmount) || 0, spendLabel);
    if (error) setErr(error);
    else setMsg("Spend request sent to parent for approval");
  }

  function startPlan() {
    setMsg(null);
    setErr(null);
    const childId = planChildId || kidsWallets[0]?.id;
    if (!childId) {
      setErr("Create a kids wallet first");
      return;
    }
    const error = subscribeKidsCoins(
      childId,
      Number(monthlyBpc) || 0,
      planNote || undefined,
    );
    if (error) setErr(error);
    else {
      setMsg("Kids coin plan started — contribute monthly, collect later");
      setPlanNote("");
    }
  }

  return (
    <AppPage
      title="Kids / Family"
      subtitle="Sub-wallets · monthly gold coins · collect later"
      actions={
        <Link href="/kids-invest/">
          <SecondaryButton>How kids invest works</SecondaryButton>
        </Link>
      }
    >
      {err && <Notice tone="err">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kidsWallets.map((w) => {
          const plan = kidsCoinPlans.find(
            (p) => p.childWalletId === w.id && p.status !== "cancelled",
          );
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => setActiveWallet(w.id)}
              className={`rounded-lg border p-4 text-left transition ${
                activeWallet.id === w.id
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-[var(--color-line)] bg-[var(--color-surface)] hover:border-emerald-400/50"
              }`}
            >
              <p className="font-bold text-heading">{w.name}</p>
              <p className="mt-2 text-2xl font-extrabold text-heading">
                {formatEur(walletTotal(w))}
              </p>
              <p className="mt-2 text-xs text-muted">
                Au {formatGrams(w.balances.goldGrams)} · Limit{" "}
                {formatEur(w.monthlyLimitEur ?? 0)}
              </p>
              {plan ? (
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  {plan.monthlyBpc.toLocaleString()} BPC/mo · locked{" "}
                  {plan.accumulatedBpc.toLocaleString()} BPC
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      <Panel
        title="Kids invest — monthly coins"
        description="Subscribe BPC for a child. Coins stay locked until you collect into their gold pocket."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <Field label="Child wallet">
              <select
                className={inputClass}
                value={planChildId || kidsWallets[0]?.id || ""}
                onChange={(e) => setPlanChildId(e.target.value)}
              >
                {kidsWallets.length === 0 ? (
                  <option value="">Create a kids wallet first</option>
                ) : (
                  kidsWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label="Monthly coins (BPC)">
              <input
                className={inputClass}
                type="number"
                min={1}
                value={monthlyBpc}
                onChange={(e) => setMonthlyBpc(e.target.value)}
              />
            </Field>
            <p className="text-xs text-muted">
              ≈ {formatEur(estMonthlyEur)} / month from Personal (practice
              prices) · 1 BPC = 0.0001 g gold
            </p>
            <Field label="Note (optional)">
              <input
                className={inputClass}
                value={planNote}
                onChange={(e) => setPlanNote(e.target.value)}
                placeholder="Birthday fund / school savings"
              />
            </Field>
            <PrimaryButton
              onClick={startPlan}
              disabled={!practiceEnabled || kidsWallets.length === 0}
            >
              Start monthly plan
            </PrimaryButton>
          </div>

          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2,#f8f7f4)] p-4 text-sm leading-relaxed text-muted">
            <p className="font-semibold text-heading">How it works</p>
            <ol className="mt-3 list-decimal space-y-2 pl-4">
              <li>Subscribe a monthly BPC amount for a child.</li>
              <li>
                Tap <strong>Contribute this month</strong> — Personal fiat
                buys coins that stay locked.
              </li>
              <li>
                When ready, <strong>Collect</strong> moves locked coins into
                the child’s gold pocket.
              </li>
            </ol>
            <p className="mt-4 text-xs">
              Practice mode only until live custody is signed. Live orders and
              P&amp;L stay on the{" "}
              <Link href="/app/" className="font-bold text-navy underline">
                dashboard
              </Link>
              .
            </p>
          </div>
        </div>

        {kidsCoinPlans.length > 0 ? (
          <div className="mt-6">
            <DataTable
              columns={[
                "Child",
                "Monthly",
                "Locked",
                "Collected",
                "Status",
                "Actions",
              ]}
              empty="No plans"
              rows={kidsCoinPlans.map((p) => {
                const child =
                  state.wallets.find((w) => w.id === p.childWalletId)?.name ??
                  "—";
                return [
                  child,
                  `${p.monthlyBpc.toLocaleString()} BPC`,
                  p.accumulatedBpc.toLocaleString(),
                  p.collectedBpc.toLocaleString(),
                  <span key="st" className="capitalize">
                    {p.status}
                  </span>,
                  <div key="a" className="flex flex-wrap gap-1">
                    {p.status === "active" ? (
                      <button
                        type="button"
                        className="rounded border border-gold/50 px-2 py-0.5 text-[11px] font-bold text-heading hover:bg-gold/10"
                        onClick={() => {
                          setMsg(null);
                          setErr(null);
                          const e = contributeKidsCoins(p.id);
                          if (e) setErr(e);
                          else setMsg("Month contributed — coins locked");
                        }}
                      >
                        Contribute
                      </button>
                    ) : null}
                    {p.accumulatedBpc > 0 ? (
                      <button
                        type="button"
                        className="rounded border border-emerald-500/50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-500/10"
                        onClick={() => {
                          setMsg(null);
                          setErr(null);
                          const e = collectKidsCoins(p.id);
                          if (e) setErr(e);
                          else setMsg("Collected into kids gold pocket");
                        }}
                      >
                        Collect
                      </button>
                    ) : null}
                    {p.status === "active" ? (
                      <button
                        type="button"
                        className="rounded border border-[var(--color-line)] px-2 py-0.5 text-[11px] font-semibold text-muted"
                        onClick={() => {
                          setKidsCoinPlanStatus(p.id, "paused");
                          setMsg("Plan paused");
                        }}
                      >
                        Pause
                      </button>
                    ) : null}
                    {p.status === "paused" ? (
                      <button
                        type="button"
                        className="rounded border border-[var(--color-line)] px-2 py-0.5 text-[11px] font-semibold text-muted"
                        onClick={() => {
                          setKidsCoinPlanStatus(p.id, "active");
                          setMsg("Plan resumed");
                        }}
                      >
                        Resume
                      </button>
                    ) : null}
                    {p.status !== "cancelled" ? (
                      <button
                        type="button"
                        className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-semibold text-red-700"
                        onClick={() => {
                          setKidsCoinPlanStatus(p.id, "cancelled");
                          setMsg("Plan cancelled");
                        }}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>,
                ];
              })}
            />
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Add child wallet" description="Nested under Personal">
          <Field label="Child name">
            <input
              className={inputClass}
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="Mia"
            />
          </Field>
          <PrimaryButton
            className="mt-4"
            onClick={addChild}
            disabled={!practiceEnabled}
          >
            Create kids wallet
          </PrimaryButton>
        </Panel>

        <Panel
          title="Request spend"
          description="Child asks parent to top up / approve"
        >
          <div className="space-y-3">
            <Field label="Amount (EUR)">
              <input
                className={inputClass}
                type="number"
                value={spendAmount}
                onChange={(e) => setSpendAmount(e.target.value)}
              />
            </Field>
            <Field label="What for?">
              <input
                className={inputClass}
                value={spendLabel}
                onChange={(e) => setSpendLabel(e.target.value)}
              />
            </Field>
            <PrimaryButton onClick={requestSpend} disabled={!practiceEnabled}>
              Request parent approval
            </PrimaryButton>
          </div>
        </Panel>

        <Panel title="Parent inbox" description="Approve or deny pending spends">
          {allPending.length === 0 ? (
            <p className="text-sm text-muted">No pending requests.</p>
          ) : (
            <ul className="space-y-3">
              {allPending.map(({ wallet, approval }) => (
                <li
                  key={approval.id}
                  className="rounded-lg border border-[var(--color-line)] p-3"
                >
                  <p className="text-sm font-semibold text-heading">
                    {wallet.name} · {formatEur(approval.amountEur)}
                  </p>
                  <p className="text-xs text-muted">{approval.label}</p>
                  <div className="mt-2 flex gap-2">
                    <PrimaryButton
                      onClick={() => {
                        const e = resolveKidsSpend(approval.id, true);
                        if (e) setErr(e);
                        else setMsg("Approved — funded from Personal");
                      }}
                    >
                      Approve
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() => {
                        resolveKidsSpend(approval.id, false);
                        setMsg("Denied");
                      }}
                    >
                      Deny
                    </SecondaryButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Kids wallets" description="Activity & limits">
        <DataTable
          columns={["Wallet", "Fiat", "Gold", "Monthly limit", "Spent", "Pending"]}
          empty="No kids wallets"
          rows={kidsWallets.map((w) => [
            w.name,
            formatEur(w.balances.fiatEur),
            formatGrams(w.balances.goldGrams),
            formatEur(w.monthlyLimitEur ?? 0),
            formatEur(w.spentThisMonthEur ?? 0),
            String(
              (w.pendingApprovals ?? []).filter((a) => a.status === "pending")
                .length,
            ),
          ])}
        />
      </Panel>
    </AppPage>
  );
}
