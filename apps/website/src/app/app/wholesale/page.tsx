"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppPage } from "@/components/app/AppShell";
import {
  Field,
  Notice,
  Panel,
  PrimaryButton,
  SecondaryButton,
  inputClass,
} from "@/components/app/chrome";
import {
  formatEur,
  formatGrams,
  usePractice,
} from "@/lib/app/practice-store";
import { PRACTICE_PRICES } from "@/lib/app/types";
import { useGoldService } from "@/lib/gold-service/store";
import {
  goldSkus,
  quoteWholesaleLines,
  RETAIL_SPREAD_PCT,
  WHOLESALE_VOLUME_TIERS,
} from "@/lib/gold-service/wholesale";
import { useMetalQuotes } from "@/lib/metal-quotes";

export default function BusinessWholesalePage() {
  const {
    activeWallet,
    setActiveWallet,
    state,
    buyWholesaleGold,
    practiceEnabled,
  } = usePractice();
  const gs = useGoldService();
  const { gold } = useMetalQuotes("EUR");
  const price =
    gold?.pricePerGram ?? PRACTICE_PRICES.goldEurPerGram;

  const biz = state.wallets.find((w) => w.kind === "business");
  const skus = goldSkus().filter((s) => s.form !== "gram_loose");
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(skus.map((s) => [s.id, String(s.minUnits)])),
  );
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(skus.map((s) => [s.id, s.id === "au-bar-10g"])),
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const lines = useMemo(
    () =>
      skus
        .filter((s) => selected[s.id])
        .map((s) => ({
          skuId: s.id,
          units: Math.max(0, Math.floor(Number(qty[s.id]) || 0)),
        }))
        .filter((l) => l.units > 0),
    [skus, selected, qty],
  );

  const quote = useMemo(() => {
    if (lines.length === 0) return null;
    const q = quoteWholesaleLines("business", lines, price);
    return "error" in q ? null : q;
  }, [lines, price]);

  const quoteError = useMemo(() => {
    if (lines.length === 0) return null;
    const q = quoteWholesaleLines("business", lines, price);
    return "error" in q ? q.error : null;
  }, [lines, price]);

  const tiers = WHOLESALE_VOLUME_TIERS.filter((t) => t.channel === "business");
  const bizOrders = gs.wholesaleOrders.filter((o) => o.channel === "business");

  function ensureBusinessWallet() {
    if (!biz) {
      setErr("Business wallet missing — reset practice in Profile.");
      return false;
    }
    if (activeWallet.id !== biz.id) setActiveWallet(biz.id);
    return true;
  }

  function placeBuy() {
    setMsg(null);
    setErr(null);
    if (!practiceEnabled) {
      setErr("Enable Practice mode in Profile first.");
      return;
    }
    if (!quote || quoteError) {
      setErr(quoteError ?? "Build a valid wholesale ticket first.");
      return;
    }
    if (!ensureBusinessWallet()) return;

    const recorded = gs.placeWholesaleOrder({
      channel: "business",
      lines,
      pricePerGramEur: price,
      note: "Business wallet wholesale buy",
    });
    if (!recorded.ok) {
      setErr(recorded.error);
      return;
    }

    const error = buyWholesaleGold(quote.totalGrams, quote.blendedSpreadPct);
    if (error) {
      setErr(error);
      return;
    }
    gs.advanceWholesaleOrder(recorded.order.id, "confirmed");
    gs.receiveWholesaleOrder(recorded.order.id);
    setMsg(
      `Wholesale fill ${recorded.order.id}: +${formatGrams(quote.totalGrams)} gold into Business · ${formatEur(quote.totalEur)} all-in (${quote.tier.label}, ${(quote.blendedSpreadPct * 100).toFixed(2)}% vs retail ${(RETAIL_SPREAD_PCT * 100).toFixed(1)}%). Practice only — not vaulted metal.`,
    );
  }

  return (
    <AppPage
      title="Wholesale gold"
      subtitle="B2B bulk denominations · partner-style spreads for company wallets"
    >
      {err && <Notice tone="err">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}
      <Notice tone="info">
        Wholesale is for Business wallets — bars and coins at bulk spreads, not a
        retail factory catalog. Live allocated delivery stays gated until custody
        certification.{" "}
        <Link href="/partner/wholesale/" className="font-bold underline">
          Partner replenishment panel
        </Link>
        {" · "}
        <Link href="/app/trade/" className="font-bold underline">
          Retail order ticket
        </Link>
      </Notice>

      <div className="grid gap-3 sm:grid-cols-3">
        {tiers.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg border p-4 text-sm ${
              quote?.tier.id === t.id
                ? "border-gold bg-gold/10"
                : "border-[var(--color-line)] bg-[var(--color-surface)]"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              {t.label}
            </div>
            <div className="mt-1 font-bold text-heading">
              {t.minTotalGrams === 0 ? "Any size" : `≥ ${t.minTotalGrams} g`}
            </div>
            <p className="mt-2 text-xs text-muted">{t.description}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Wholesale ticket" className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-2">
            {skus.map((s) => {
              const on = Boolean(selected[s.id]);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    setSelected((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                  }
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold ${
                    on
                      ? "border-navy bg-navy text-white"
                      : "border-[var(--color-line)] text-heading"
                  }`}
                >
                  <div>{s.label}</div>
                  <div className={on ? "text-white/70" : "text-muted"}>
                    MOQ {s.minUnits} · {(s.businessSpreadPct * 100).toFixed(2)}%
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {skus
              .filter((s) => selected[s.id])
              .map((s) => (
                <Field key={s.id} label={`Units · ${s.label}`}>
                  <input
                    className={inputClass}
                    type="number"
                    min={0}
                    step={1}
                    value={qty[s.id] ?? ""}
                    onChange={(e) =>
                      setQty((prev) => ({ ...prev, [s.id]: e.target.value }))
                    }
                  />
                </Field>
              ))}
          </div>

          {quoteError ? (
            <p className="mt-4 text-sm text-red-600">{quoteError}</p>
          ) : null}

          {quote ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Spot / practice</dt>
                <dd className="font-semibold">{formatEur(price)} / g</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Tier</dt>
                <dd className="font-semibold">{quote.tier.label}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Total grams</dt>
                <dd>{formatGrams(quote.totalGrams)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Metal cost</dt>
                <dd>{formatEur(quote.metalCostEur)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">
                  Wholesale spread ({(quote.blendedSpreadPct * 100).toFixed(2)}%)
                </dt>
                <dd>{formatEur(quote.spreadEur)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Saved vs retail 0.5%</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatEur(Math.max(0, quote.savingsVsRetailEur))}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[var(--color-line)] pt-2">
                <dt className="font-semibold text-heading">Business pays</dt>
                <dd className="font-bold text-heading">
                  {formatEur(quote.totalEur)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-muted">
              Select at least one denomination to quote.
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton
              onClick={placeBuy}
              disabled={!quote || Boolean(quoteError) || !practiceEnabled}
            >
              Fill wholesale (practice)
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                if (biz) setActiveWallet(biz.id);
              }}
            >
              Switch to Business wallet
            </SecondaryButton>
          </div>
        </Panel>

        <Panel
          title="Business pocket"
          description={biz?.name ?? "No business wallet"}
        >
          {biz ? (
            <ul className="space-y-3 text-sm">
              <li className="flex justify-between">
                <span className="text-muted">Fiat</span>
                <span className="font-semibold">
                  {formatEur(biz.balances.fiatEur)}
                </span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Gold</span>
                <span className="font-semibold">
                  {formatGrams(biz.balances.goldGrams)}
                </span>
              </li>
            </ul>
          ) : (
            <p className="text-sm text-muted">Reset practice to restore Business.</p>
          )}
          <p className="mt-4 text-xs text-muted">
            Recent wholesale fills: {bizOrders.length}. Debits Business fiat and
            credits gold grams locally.
          </p>
        </Panel>
      </div>
    </AppPage>
  );
}
