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
import { formatEur, usePractice } from "@/lib/app/practice-store";
import type { VoucherAudience, VoucherSpendAt, VoucherUnit } from "@/lib/app/types";
import {
  VOUCHER_AUDIENCES,
  VOUCHER_SPEND_AT,
  VOUCHER_UNITS,
  spendAtLabel,
} from "@/lib/vouchers";

export default function VouchersPage() {
  const {
    state,
    activeWallet,
    vouchers,
    createVoucher,
    giftVoucher,
    redeemVoucher,
    practiceEnabled,
  } = usePractice();

  const [audience, setAudience] = useState<VoucherAudience>("individual");
  const [unit, setUnit] = useState<VoucherUnit>("eur");
  const [amount, setAmount] = useState("50");
  const [amountBpc, setAmountBpc] = useState("500");
  const [spendAt, setSpendAt] = useState<VoucherSpendAt>("any_partner");
  const [note, setNote] = useState("");
  const [giftToOnCreate, setGiftToOnCreate] = useState("");
  const [asGift, setAsGift] = useState(false);
  const [code, setCode] = useState("");
  const [intoWallet, setIntoWallet] = useState(activeWallet.id);
  const [giftId, setGiftId] = useState("");
  const [giftTo, setGiftTo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function create() {
    setMsg(null);
    setErr(null);
    const error = createVoucher(
      unit === "gold_bpc" ? Number(amountBpc) || 0 : Number(amount) || 0,
      {
        note: note || undefined,
        audience,
        unit,
        amountBpc: unit === "gold_bpc" ? Number(amountBpc) || 0 : undefined,
        spendAt,
        giftTo: asGift ? giftToOnCreate : undefined,
      },
    );
    if (error) setErr(error);
    else {
      setMsg(
        asGift && giftToOnCreate.trim()
          ? `Gift voucher created for ${giftToOnCreate}`
          : `Revolution Voucher created from ${activeWallet.name}`,
      );
      setNote("");
      setGiftToOnCreate("");
    }
  }

  function redeem() {
    setMsg(null);
    setErr(null);
    const error = redeemVoucher(code, intoWallet);
    if (error) setErr(error);
    else {
      setMsg("Voucher redeemed into selected wallet");
      setCode("");
    }
  }

  function gift() {
    setMsg(null);
    setErr(null);
    const error = giftVoucher(giftId, giftTo);
    if (error) setErr(error);
    else {
      setMsg(`Marked as gifted to ${giftTo}`);
      setGiftTo("");
    }
  }

  return (
    <AppPage
      title="Revolution Vouchers"
      subtitle={`Buy · gift · redeem · from ${activeWallet.name}`}
      actions={
        <Link href="/vouchers/">
          <SecondaryButton>About vouchers</SecondaryButton>
        </Link>
      }
    >
      {err && <Notice tone="err">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="flex flex-wrap gap-2">
        {VOUCHER_AUDIENCES.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAudience(a.id)}
            className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
              audience === a.id
                ? "border-gold bg-gold/15 text-heading"
                : "border-[var(--color-line)] text-muted hover:border-gold/40"
            }`}
          >
            {a.title}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">
        {VOUCHER_AUDIENCES.find((a) => a.id === audience)?.blurb}
      </p>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title={asGift ? "Buy as a gift" : "Buy voucher"}
          description="Debits the active wallet"
        >
          <div className="space-y-3">
            <Field label="Unit">
              <select
                className={inputClass}
                value={unit}
                onChange={(e) => setUnit(e.target.value as VoucherUnit)}
              >
                {VOUCHER_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </Field>
            {unit === "gold_bpc" ? (
              <Field label="Gold coins (BPC)">
                <input
                  className={inputClass}
                  type="number"
                  value={amountBpc}
                  onChange={(e) => setAmountBpc(e.target.value)}
                />
              </Field>
            ) : (
              <Field label="Amount (EUR)">
                <input
                  className={inputClass}
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
            )}
            <Field label="Spend at">
              <select
                className={inputClass}
                value={spendAt}
                onChange={(e) => setSpendAt(e.target.value as VoucherSpendAt)}
              >
                {VOUCHER_SPEND_AT.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm text-heading">
              <input
                type="checkbox"
                checked={asGift}
                onChange={(e) => setAsGift(e.target.checked)}
              />
              This is a gift
            </label>
            {asGift ? (
              <Field label="Gift to (name or email)">
                <input
                  className={inputClass}
                  value={giftToOnCreate}
                  onChange={(e) => setGiftToOnCreate(e.target.value)}
                  placeholder="Alex · alex@example.com"
                />
              </Field>
            ) : null}
            <Field label="Note (optional)">
              <input
                className={inputClass}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Birthday / staff bonus / client gift"
              />
            </Field>
            <PrimaryButton onClick={create} disabled={!practiceEnabled}>
              {asGift ? "Create gift voucher" : "Create voucher"}
            </PrimaryButton>
          </div>
        </Panel>

        <Panel title="Redeem" description="Choose destination wallet">
          <div className="space-y-3">
            <Field label="Code">
              <input
                className={inputClass}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="RV-XXXX-XXXX"
              />
            </Field>
            <Field label="Redeem into">
              <select
                className={inputClass}
                value={intoWallet}
                onChange={(e) => setIntoWallet(e.target.value)}
              >
                {state.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </Field>
            <PrimaryButton onClick={redeem} disabled={!practiceEnabled}>
              Redeem
            </PrimaryButton>
          </div>
        </Panel>

        <Panel title="Gift an existing voucher" description="Mark active → gifted">
          <div className="space-y-3">
            <Field label="Voucher">
              <select
                className={inputClass}
                value={giftId}
                onChange={(e) => setGiftId(e.target.value)}
              >
                <option value="">Select…</option>
                {vouchers
                  .filter((v) => v.status === "active")
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code} · {formatEur(v.amountEur)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Gift to">
              <input
                className={inputClass}
                value={giftTo}
                onChange={(e) => setGiftTo(e.target.value)}
                placeholder="Name or email"
              />
            </Field>
            <SecondaryButton onClick={gift}>Mark as gifted</SecondaryButton>
          </div>
        </Panel>
      </div>

      <Panel title="Voucher ledger" description="All practice Revolution Vouchers">
        <DataTable
          columns={["Code", "Value", "Audience", "Spend", "Status", "Note"]}
          empty="No vouchers yet — create one for yourself or as a gift."
          rows={vouchers.map((v) => [
            <span key="c" className="font-mono text-xs font-semibold">
              {v.code}
            </span>,
            v.unit === "gold_bpc"
              ? `${(v.amountBpc ?? 0).toLocaleString()} BPC`
              : formatEur(v.amountEur),
            <span key="a" className="capitalize">
              {v.audience ?? "individual"}
            </span>,
            spendAtLabel(v.spendAt),
            <span key="s" className="capitalize">
              {v.status}
              {v.giftTo ? ` → ${v.giftTo}` : ""}
            </span>,
            v.note ?? "—",
          ])}
        />
      </Panel>
    </AppPage>
  );
}
