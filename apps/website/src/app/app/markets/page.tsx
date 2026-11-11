"use client";

import { useState } from "react";
import { AppPage } from "@/components/app/AppShell";
import {
  Field,
  Notice,
  Panel,
  PrimaryButton,
  inputClass,
} from "@/components/app/chrome";
import {
  formatEur,
  formatGrams,
  usePractice,
} from "@/lib/app/practice-store";
import { PRACTICE_PRICES } from "@/lib/app/types";
import { useMetalQuotes } from "@/lib/metal-quotes";

export default function MarketsPage() {
  const { state, contributeToVault, practiceEnabled } = usePractice();
  const { gold, silver, live, payload } = useMetalQuotes("EUR");
  const vault = state.wallets.find((w) => w.kind === "savings");
  const personal = state.wallets.find((w) => w.kind === "personal");
  const [grams, setGrams] = useState("1");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const market = [
    {
      symbol: "XAU",
      label: "Gold",
      price: gold?.pricePerGram ?? PRACTICE_PRICES.goldEurPerGram,
    },
    {
      symbol: "XAG",
      label: "Silver",
      price: silver?.pricePerGram ?? PRACTICE_PRICES.silverEurPerGram,
    },
  ];

  function contribute() {
    setMsg(null);
    setErr(null);
    const error = contributeToVault(Number(grams) || 0);
    if (error) setErr(error);
    else {
      setMsg("Savings pocket updated — practice gold only (not custody).");
      setGrams("");
    }
  }

  return (
    <AppPage
      title="Markets"
      subtitle="London-linked spot · practice / allocation pending certification"
    >
      {err && <Notice tone="err">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 font-semibold text-heading">
          kind: {payload?.kind ?? (live ? "indicative_spot" : "…")}
        </span>
        <span className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 font-semibold text-heading">
          source: {payload?.source ?? "—"}
        </span>
        <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-bold text-amber-900">
          liveCustody: false
        </span>
      </div>

      <Panel
        title="London-linked prices"
        description="Spot for quoting only — not custody and not vaulted metal"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {market.map((m) => (
            <div
              key={m.symbol}
              className="rounded-lg border border-[var(--color-line)] p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-heading">{m.label}</p>
                  <p className="text-xs text-muted">{m.symbol}</p>
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-heading">
                {formatEur(m.price)}
                <span className="text-sm font-medium text-muted"> / g</span>
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Gold Vault"
          description="Savings pocket nested under Personal (Revolut-style vault)"
        >
          <p className="text-3xl font-extrabold text-heading">
            {formatGrams(vault?.balances.goldGrams ?? 0)}
          </p>
          <p className="mt-1 text-sm text-muted">
            Free gold in Personal: {formatGrams(personal?.balances.goldGrams ?? 0)}
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <Field label="Grams to contribute">
              <input
                className={inputClass}
                type="number"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
              />
            </Field>
            <PrimaryButton onClick={contribute} disabled={!practiceEnabled}>
              Move to vault
            </PrimaryButton>
          </div>
          <p className="mt-3 text-xs text-muted">
            Practice transfer only — not a custodial vault allocation.
          </p>
        </Panel>

        <Panel
          title="Mint · Redeem · Reserves"
          description="Live custody is not enabled yet"
        >
          <Notice tone="info">
            Physical mint, redeem, and proof-of-reserve stay offline until certified
            vault partners go live. Practice balances are not vaulted or redeemable
            metal.
          </Notice>
          <div className="mt-4 grid gap-2">
            {["Mint against vault deposit", "Redeem to physical delivery", "Live proof of reserves"].map(
              (label) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-lg border border-dashed border-[var(--color-line)] px-4 py-3 text-sm"
                >
                  <span className="font-semibold text-heading">{label}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Coming soon
                  </span>
                </div>
              ),
            )}
          </div>
        </Panel>
      </div>

      <Panel title="How multi-wallet works">
        <ul className="list-disc space-y-2 ps-5 text-sm text-muted">
          <li>Personal — everyday spending + metal pockets</li>
          <li>Business — company treasury with team roles</li>
          <li>Kids / Family — parent limits &amp; approvals</li>
          <li>Savings / Vault — lock metal away from spending (practice pocket)</li>
          <li>Switch wallets anytime from the sidebar switcher</li>
        </ul>
      </Panel>
    </AppPage>
  );
}
