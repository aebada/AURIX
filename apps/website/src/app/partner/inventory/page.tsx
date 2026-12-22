"use client";

import Link from "next/link";
import { useGoldService } from "@/lib/gold-service/store";
import { getWholesaleSku } from "@/lib/gold-service/wholesale";

export default function PartnerInventoryPage() {
  const gs = useGoldService();
  const byCountry = gs.locations.reduce<Record<string, number>>((acc, l) => {
    acc[l.country] = (acc[l.country] || 0) + 1;
    return acc;
  }, {});
  const goldGrams = gs.inventoryGramsOnHand("gold");
  const low = gs.lowStockLines();
  const openWholesale = gs.wholesaleOrders.filter(
    (o) =>
      o.channel === "partner" &&
      !["received", "cancelled"].includes(o.status),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-heading">Inventory</h1>
          <p className="mt-2 text-sm text-muted">
            On-hand stock by gold denomination. Live metal inventory activates with
            certified partners only.
          </p>
        </div>
        <Link
          href="/partner/wholesale/"
          className="rounded-full bg-[var(--color-navy)] px-5 py-2.5 text-xs font-bold text-white"
        >
          Wholesale replenishment
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
          <div className="text-xs font-bold uppercase text-muted">Gold on hand</div>
          <div className="mt-2 text-3xl font-extrabold">{goldGrams.toFixed(1)} g</div>
        </div>
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
          <div className="text-xs font-bold uppercase text-muted">Low-stock SKUs</div>
          <div className="mt-2 text-3xl font-extrabold">{low.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
          <div className="text-xs font-bold uppercase text-muted">Open wholesale</div>
          <div className="mt-2 text-3xl font-extrabold">{openWholesale.length}</div>
        </div>
      </div>

      {low.length > 0 ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold text-heading">Low stock</p>
          <ul className="mt-2 space-y-1 text-muted">
            {low.map((l) => {
              const sku = getWholesaleSku(l.skuId);
              return (
                <li key={l.skuId}>
                  {sku?.label ?? l.skuId}: {l.unitsOnHand} on hand (alert ≤{" "}
                  {l.lowStockAt})
                </li>
              );
            })}
          </ul>
          <Link
            href="/partner/wholesale/"
            className="mt-3 inline-block text-xs font-bold text-gold-dark underline"
          >
            Order wholesale gold →
          </Link>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)]">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="border-b border-[var(--color-line)] text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Denomination</th>
              <th className="px-4 py-3">Units</th>
              <th className="px-4 py-3">Grams</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {gs.inventory.map((line) => {
              const sku = getWholesaleSku(line.skuId);
              const grams = (sku?.grams ?? 0) * line.unitsOnHand;
              const isLow = line.unitsOnHand <= line.lowStockAt;
              return (
                <tr
                  key={line.skuId}
                  className="border-b border-[var(--color-line)] last:border-0"
                >
                  <td className="px-4 py-3 font-semibold text-heading">
                    {sku?.label ?? line.skuId}
                  </td>
                  <td className="px-4 py-3">{line.unitsOnHand}</td>
                  <td className="px-4 py-3">{grams.toFixed(1)} g</td>
                  <td className="px-4 py-3">
                    {isLow ? (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        Low
                      </span>
                    ) : (
                      <span className="text-muted">OK</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5 text-sm">
        <h2 className="font-extrabold">Network coverage (prospects)</h2>
        <ul className="mt-3 space-y-1">
          {Object.entries(byCountry).map(([c, n]) => (
            <li key={c}>
              {c}: {n} locations
            </li>
          ))}
        </ul>
        <Link
          href="/partner/wholesale/"
          className="mt-4 inline-flex rounded-full border px-4 py-2 text-xs font-semibold"
        >
          Request replenishment via wholesale
        </Link>
      </div>
    </div>
  );
}
