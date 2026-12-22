"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AppPage } from "@/components/app/AppShell";
import {
  DataTable,
  Notice,
  Panel,
  PrimaryButton,
  SecondaryButton,
} from "@/components/app/chrome";
import {
  formatEur,
  formatGrams,
  kindLabel,
  usePractice,
} from "@/lib/app/practice-store";
import { useMetalAccount } from "@/lib/app/metal-account";
import { buildPortfolioSnapshot } from "@/lib/app/portfolio";
import { useMetalQuotes } from "@/lib/metal-quotes";
import { useAuth } from "@/lib/auth-context";
import { AUTH_LOGIN_HREF, AUTH_REGISTER_HREF } from "@/lib/auth-urls";
import { AuthNavLink } from "@/components/AuthNavLink";

export default function AppOverviewPage() {
  const { user } = useAuth();
  const { wallet, orders, loading, signedIn } = useMetalAccount();
  const { gold, silver } = useMetalQuotes("EUR");
  const {
    state,
    activeWallet,
    walletTotal,
    txnsForActive,
    practiceEnabled,
    setActiveWallet,
  } = usePractice();
  const kidsCoinPlans: Array<{
    childWalletId: string;
    monthlyBpc: number;
    accumulatedBpc: number;
    collectedBpc: number;
    status: string;
  }> = [];

  const portfolio = useMemo(
    () =>
      buildPortfolioSnapshot({
        liveWallet: wallet,
        orders,
        wallets: state.wallets,
        goldPricePerGram: gold?.pricePerGram,
        silverPricePerGram: silver?.pricePerGram,
      }),
    [wallet, orders, state.wallets, gold?.pricePerGram, silver?.pricePerGram],
  );

  const b = activeWallet.balances;
  const recentOrders = orders.slice(0, 6);
  const pnlPositive = portfolio.pnlEur >= 0;

  return (
    <AppPage
      title={signedIn ? "Dashboard" : "Overview"}
      subtitle={
        signedIn
          ? `Welcome back${user?.fullName ? `, ${user.fullName}` : ""} · amounts, win / lose & recommendations`
          : "Sign in for live orders & P&L — or explore practice wallets"
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/app/trade/">
            <PrimaryButton>Order gold</PrimaryButton>
          </Link>
          <Link href="/app/family/">
            <SecondaryButton>Kids invest</SecondaryButton>
          </Link>
        </div>
      }
    >
      {!signedIn ? (
        <Notice tone="info">
          <span className="font-semibold text-heading">Sign in</span> to track
          order amounts, win/lose vs spot, and recommendations.{" "}
          <AuthNavLink href={AUTH_LOGIN_HREF} className="font-bold underline">
            Log in
          </AuthNavLink>{" "}
          or{" "}
          <AuthNavLink href={AUTH_REGISTER_HREF} className="font-bold underline">
            create an account
          </AuthNavLink>
          .
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-gold/40 bg-gold/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Invested (orders)
          </p>
          <p className="mt-2 text-2xl font-extrabold text-heading">
            {loading ? "…" : formatEur(portfolio.investedEur)}
          </p>
          <p className="mt-1 text-xs text-muted">Sum of paid metal orders</p>
        </div>
        <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Marked value
          </p>
          <p className="mt-2 text-2xl font-extrabold text-heading">
            {loading ? "…" : formatEur(portfolio.marketValueEur)}
          </p>
          <p className="mt-1 text-xs text-muted">London-linked spot</p>
        </div>
        <div
          className={`rounded-lg border p-4 ${
            pnlPositive
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-red-400/40 bg-red-500/10"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Win / lose
          </p>
          <p
            className={`mt-2 text-2xl font-extrabold ${
              pnlPositive ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {loading
              ? "…"
              : `${pnlPositive ? "+" : ""}${formatEur(portfolio.pnlEur)}`}
          </p>
          <p className="mt-1 text-xs text-muted">
            {portfolio.pnlPct >= 0 ? "+" : ""}
            {portfolio.pnlPct.toFixed(2)}% · {portfolio.wins} win ·{" "}
            {portfolio.losses} lose
          </p>
        </div>
        <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Gold · Silver
          </p>
          <p className="mt-2 text-lg font-extrabold text-heading">
            {formatGrams(wallet?.goldGrams ?? 0)} Au
          </p>
          <p className="mt-1 text-sm font-semibold text-heading">
            {formatGrams(wallet?.silverGrams ?? 0)} Ag
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Positions"
          description="Orders vs spot · practice lines flat"
          className="lg:col-span-3"
        >
          <DataTable
            columns={["Position", "Amount", "Cost", "Marked", "P&L"]}
            empty="No orders yet — Order gold to populate win/lose."
            rows={portfolio.positions
              .filter((p) => p.metal !== "fiat")
              .slice(0, 8)
              .map((p) => [
                <span key="l" className="font-medium text-heading">
                  {p.label}
                </span>,
                p.amountLabel,
                formatEur(p.costBasisEur),
                formatEur(p.marketValueEur),
                <span
                  key="pnl"
                  className={
                    p.pnlEur >= 0
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-red-700"
                  }
                >
                  {p.pnlEur >= 0 ? "+" : ""}
                  {formatEur(p.pnlEur)} ({p.pnlPct >= 0 ? "+" : ""}
                  {p.pnlPct.toFixed(1)}%)
                </span>,
              ])}
          />
        </Panel>

        <Panel
          title="Recommendations"
          description="Next moves based on your book"
          className="lg:col-span-2"
        >
          <ul className="space-y-4">
            {portfolio.recommendations.map((r) => (
              <li key={r.href + r.title} className="border-l-2 border-gold pl-3">
                <p className="text-sm font-bold text-heading">{r.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{r.body}</p>
                <Link
                  href={r.href}
                  className="mt-2 inline-block text-xs font-bold text-navy underline"
                >
                  Open →
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {signedIn && recentOrders.length > 0 ? (
        <Panel
          title="Recent orders"
          description="Paid / practice allocated · mint gated · liveCustody=false"
        >
          <DataTable
            columns={["When", "Metal", "Grams", "Paid", "Status"]}
            empty="No orders yet."
            rows={recentOrders.map((o) => [
              <span key="d" className="text-muted">
                {o.createdAt ? new Date(o.createdAt).toLocaleString() : "—"}
              </span>,
              <span key="m" className="capitalize">
                {o.metal}
              </span>,
              formatGrams(o.grams),
              formatEur(o.fiatEur ?? o.fiatAmount ?? 0),
              <span key="s" className="font-semibold uppercase text-gold-dark">
                {o.status}
              </span>,
            ])}
          />
        </Panel>
      ) : null}

      {kidsCoinPlans.length > 0 ? (
        <Panel title="Kids coin plans" description="Monthly BPC — collect later">
          <DataTable
            columns={["Child", "Monthly", "Locked", "Collected", "Status"]}
            empty="No kids plans"
            rows={kidsCoinPlans.map((p) => {
              const child =
                state.wallets.find((w) => w.id === p.childWalletId)?.name ?? "—";
              return [
                child,
                `${p.monthlyBpc.toLocaleString()} BPC`,
                p.accumulatedBpc.toLocaleString(),
                p.collectedBpc.toLocaleString(),
                <span key="st" className="capitalize">
                  {p.status}
                </span>,
              ];
            })}
          />
          <div className="mt-3">
            <Link href="/app/family/" className="text-sm font-bold text-navy underline">
              Manage kids invest →
            </Link>
          </div>
        </Panel>
      ) : null}

      {!practiceEnabled && (
        <Notice tone="info">
          Practice mode is off — enable it in Profile to move virtual balances.
        </Notice>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.wallets.map((w) => {
          const active = w.id === activeWallet.id;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => setActiveWallet(w.id)}
              className={`rounded-lg border p-4 text-left transition ${
                active
                  ? "border-gold bg-gold/10 shadow-sm"
                  : "border-[var(--color-line)] bg-[var(--color-surface)] hover:border-gold/40"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {kindLabel(w.kind)} · practice
              </p>
              <p className="mt-1 font-bold text-heading">{w.name}</p>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-heading">
                {formatEur(walletTotal(w))}
              </p>
              <p className="mt-1 text-xs text-muted">
                Fiat {formatEur(w.balances.fiatEur)} · Au{" "}
                {formatGrams(w.balances.goldGrams)}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title={`${activeWallet.name} pockets`}
          description="Practice fiat + metal"
          className="lg:col-span-1"
        >
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-[var(--color-line)] pb-2">
              <dt className="text-muted">Fiat (EUR)</dt>
              <dd className="font-semibold text-heading">{formatEur(b.fiatEur)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[var(--color-line)] pb-2">
              <dt className="text-muted">Gold</dt>
              <dd className="font-semibold text-heading">
                {formatGrams(b.goldGrams)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Silver</dt>
              <dd className="font-semibold text-heading">
                {formatGrams(b.silverGrams)}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Quick links" description="Your app" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { href: "/app/accounts/", label: "Accounts" },
              { href: "/app/transactions/", label: "Transactions" },
              { href: "/app/trade/", label: "Order gold" },
              { href: "/app/invest/", label: "Invest (recorded)" },
              { href: "/app/vouchers/", label: "Vouchers & gifts" },
              { href: "/app/family/", label: "Kids invest" },
              { href: "/app/profile/", label: "Profile" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg border border-[var(--color-line)] px-4 py-3 text-sm font-semibold text-heading transition hover:border-gold hover:bg-gold/5"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <Panel
        title="Practice activity"
        description={`Local practice ledger · ${activeWallet.name}`}
      >
        <DataTable
          columns={["When", "Type", "Label", "Amount"]}
          empty="No practice activity yet."
          rows={txnsForActive.slice(0, 8).map((t) => [
            <span key="d" className="text-muted">
              {new Date(t.createdAt).toLocaleString()}
            </span>,
            <span key="k" className="font-medium capitalize text-heading">
              {t.kind}
            </span>,
            <span key="l">{t.label}</span>,
            <span key="a" className="font-semibold text-heading">
              {t.amountLabel}
            </span>,
          ])}
        />
      </Panel>
    </AppPage>
  );
}
