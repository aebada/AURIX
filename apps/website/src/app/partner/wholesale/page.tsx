"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useGoldService } from "@/lib/gold-service/store";
import {
  goldSkus,
  quoteWholesaleLines,
  RETAIL_SPREAD_PCT,
  WHOLESALE_VOLUME_TIERS,
} from "@/lib/gold-service/wholesale";

export default function PartnerWholesalePage() {
  const gs = useGoldService();
  const skus = goldSkus();
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(skus.map((s) => [s.id, String(s.minUnits)])),
  );
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(skus.map((s) => [s.id, s.id === "au-bar-5g"])),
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
    const q = quoteWholesaleLines("partner", lines);
    return "error" in q ? null : q;
  }, [lines]);

  const quoteError = useMemo(() => {
    if (lines.length === 0) return null;
    const q = quoteWholesaleLines("partner", lines);
    return "error" in q ? q.error : null;
  }, [lines]);

  const partnerOrders = gs.wholesaleOrders.filter((o) => o.channel === "partner");
  const volumeTiers = WHOLESALE_VOLUME_TIERS.filter((t) => t.channel === "partner");

  function placeOrder() {
    setMsg(null);
    setErr(null);
    if (!gs.state.partnerSession) {
      setErr("Turn on partner mode first.");
      return;
    }
    const result = gs.placeWholesaleOrder({ channel: "partner", lines });
    if (!result.ok) {
      setErr(result.error);
      return;
    }
    setMsg(
      `Wholesale request ${result.order.id} · ${result.order.totalGrams} g · €${result.order.totalEur.toFixed(2)} (${result.order.tierLabel}). Practice only — live vault delivery gated.`,
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-heading">Wholesale gold</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Replenish counter inventory with standard bullion denominations at partner
          wholesale spreads — bars and coins for pickup fulfillment, not a factory
          catalog. Practice quotes until custody partners are live.
        </p>
        <p className="mt-2 text-xs text-muted">
          Retail reference spread {(RETAIL_SPREAD_PCT * 100).toFixed(1)}% · partner
          bands from ~0.06–0.20% before volume relief.{" "}
          <Link href="/partner/inventory/" className="font-semibold text-gold-dark underline">
            View inventory
          </Link>
        </p>
      </div>

      {err ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
          {err}
        </div>
      ) : null}
      {msg ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
          {msg}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {volumeTiers.map((t) => (
          <div
            key={t.id}
            className={`rounded-2xl border p-4 text-sm ${
              quote?.tier.id === t.id
                ? "border-gold-dark bg-gold-dark/10"
                : "border-[var(--color-line)] bg-[var(--color-paper)]"
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-muted">
              {t.label}
            </div>
            <div className="mt-1 font-extrabold text-heading">
              {t.minTotalGrams === 0 ? "Any size" : `≥ ${t.minTotalGrams} g`}
            </div>
            <p className="mt-2 text-xs text-muted">{t.description}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[var(--color-line)] text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Denomination</th>
              <th className="px-4 py-3">Form</th>
              <th className="px-4 py-3">MOQ</th>
              <th className="px-4 py-3">Partner spread</th>
              <th className="px-4 py-3">Units</th>
            </tr>
          </thead>
          <tbody>
            {skus.map((s) => (
              <tr key={s.id} className="border-b border-[var(--color-line)] last:border-0">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={Boolean(selected[s.id])}
                    onChange={(e) =>
                      setSelected((prev) => ({ ...prev, [s.id]: e.target.checked }))
                    }
                    aria-label={`Include ${s.label}`}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-heading">{s.label}</div>
                  <div className="text-xs text-muted">
                    {s.purity} · {s.packHint ?? `${s.grams} g each`}
                  </div>
                </td>
                <td className="px-4 py-3 capitalize text-muted">{s.form.replace("_", " ")}</td>
                <td className="px-4 py-3">{s.minUnits}</td>
                <td className="px-4 py-3">
                  {(s.partnerSpreadPct * 100).toFixed(2)}%
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={qty[s.id] ?? ""}
                    onChange={(e) =>
                      setQty((prev) => ({ ...prev, [s.id]: e.target.value }))
                    }
                    className="w-20 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1.5 text-sm"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
        <h2 className="font-extrabold text-heading">Quote</h2>
        {quoteError ? (
          <p className="mt-2 text-sm text-red-700 dark:text-red-300">{quoteError}</p>
        ) : quote ? (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">Tier</dt>
              <dd className="font-semibold">{quote.tier.label}</dd>
            </div>
            <div className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">Total metal</dt>
              <dd className="font-semibold">{quote.totalGrams.toFixed(1)} g</dd>
            </div>
            <div className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">Metal cost</dt>
              <dd className="font-semibold">€{quote.metalCostEur.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">
                Wholesale spread ({(quote.blendedSpreadPct * 100).toFixed(2)}%)
              </dt>
              <dd className="font-semibold">€{quote.spreadEur.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between gap-4 sm:block">
              <dt className="text-muted">vs retail 0.5% spread</dt>
              <dd className="font-semibold text-emerald-700 dark:text-emerald-300">
                −€{Math.max(0, quote.savingsVsRetailEur).toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-[var(--color-line)] pt-2 sm:col-span-2 sm:block sm:border-0 sm:pt-0">
              <dt className="font-semibold text-heading">You pay (practice)</dt>
              <dd className="text-lg font-extrabold text-heading">
                €{quote.totalEur.toFixed(2)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">Select denominations to see a quote.</p>
        )}
        <button
          type="button"
          onClick={placeOrder}
          disabled={!quote || Boolean(quoteError)}
          className="mt-5 rounded-full bg-[var(--color-navy)] px-6 py-3 text-sm font-bold text-white disabled:opacity-40"
        >
          Request wholesale replenishment
        </button>
      </div>

      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
        <h2 className="font-extrabold text-heading">Recent wholesale orders</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {partnerOrders.length === 0 ? (
            <li className="text-muted">No wholesale orders yet.</li>
          ) : (
            partnerOrders.slice(0, 8).map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] py-2"
              >
                <div>
                  <div className="font-semibold text-heading">
                    {o.id} · {o.totalGrams} g · €{o.totalEur.toFixed(2)}
                  </div>
                  <div className="text-xs text-muted">
                    {o.tierLabel} · {o.status} ·{" "}
                    {o.lines.map((l) => `${l.units}× ${l.label}`).join(", ")}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.status === "requested" ? (
                    <button
                      type="button"
                      className="rounded-full border px-3 py-1 text-xs font-semibold"
                      onClick={() => gs.advanceWholesaleOrder(o.id, "confirmed")}
                    >
                      Confirm
                    </button>
                  ) : null}
                  {o.status === "confirmed" ? (
                    <button
                      type="button"
                      className="rounded-full border px-3 py-1 text-xs font-semibold"
                      onClick={() => gs.advanceWholesaleOrder(o.id, "shipped")}
                    >
                      Mark shipped
                    </button>
                  ) : null}
                  {["requested", "confirmed", "shipped"].includes(o.status) ? (
                    <button
                      type="button"
                      className="rounded-full bg-[var(--color-navy)] px-3 py-1 text-xs font-semibold text-white"
                      onClick={() => {
                        const r = gs.receiveWholesaleOrder(o.id);
                        setMsg(r.message);
                        if (!r.ok) setErr(r.message);
                      }}
                    >
                      Receive into inventory
                    </button>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
