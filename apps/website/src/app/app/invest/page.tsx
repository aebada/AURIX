"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
import { formatEur } from "@/lib/app/practice-store";
import {
  INSTRUMENT_COPY,
  feeFor,
  readRecordedPositions,
  recordPosition,
  requestCancelRecorded,
  subscribeRecorded,
  type RecordedInstrument,
  type RecordedPosition,
} from "@/lib/app/recorded-invest";

export default function AppInvestPage() {
  const [rows, setRows] = useState<RecordedPosition[]>([]);
  const [instrument, setInstrument] = useState<RecordedInstrument>("etf");
  const [name, setName] = useState("Global Equity ETF");
  const [amount, setAmount] = useState("100");
  const [riskAck, setRiskAck] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setRows(readRecordedPositions());
  }, []);

  useEffect(() => {
    refresh();
    return subscribeRecorded(refresh);
  }, [refresh]);

  const n = Number(amount) || 0;
  const fee = feeFor(n);
  const total = n + fee;
  const copy = INSTRUMENT_COPY[instrument];

  function submit() {
    setErr(null);
    setMsg(null);
    if (!copy.inScope) {
      setErr("Bonds are marked later — pick stocks, ETFs, or a startup commitment.");
      return;
    }
    const error = recordPosition({
      instrument,
      name,
      amountEur: n,
      riskAcked: instrument === "startup" ? riskAck : true,
    });
    if (error) setErr(error);
    else {
      setMsg(`Recorded ${copy.label}: ${name}`);
      setRiskAck(false);
      refresh();
    }
  }

  return (
    <AppPage
      title="Invest (recorded)"
      subtitle="Phase 5 slice — stocks, ETFs, startups · not live brokerage"
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/invest/">
            <SecondaryButton>How invest works</SecondaryButton>
          </Link>
          <Link href="/app/trade/">
            <SecondaryButton>Gold & silver</SecondaryButton>
          </Link>
        </div>
      }
    >
      <Notice tone="info">
        These entries are <strong>recorded in AURIX</strong> only. They are not
        broker fills, not vaulted metal, and not escrow-protected crowdfunding.
        Live rails activate after licensing and partners. See{" "}
        <Link href="/invest/#legal" className="font-bold underline">
          legal & product honesty
        </Link>
        .
      </Notice>

      {err && <Notice tone="err">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Record commitment"
          description="Fees shown before confirm"
          className="lg:col-span-3"
        >
          <div className="mb-4 flex flex-wrap gap-2">
            {(Object.keys(INSTRUMENT_COPY) as RecordedInstrument[]).map((id) => {
              const meta = INSTRUMENT_COPY[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setInstrument(id);
                    setName(
                      id === "startup"
                        ? "Startup commitment"
                        : id === "etf"
                          ? "Global Equity ETF"
                          : id === "stock"
                            ? "Sample equity"
                            : "Bond (later)",
                    );
                    setRiskAck(false);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                    instrument === id
                      ? "border-gold bg-gold/15 text-heading"
                      : "border-[var(--color-line)] text-muted"
                  }`}
                >
                  {meta.label}
                  {!meta.inScope ? " · later" : ""}
                </button>
              );
            })}
          </div>
          <p className="mb-4 text-sm text-muted">{copy.blurb}</p>

          <div className="space-y-3">
            <Field label="Name / ticker">
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Amount (EUR)">
              <input
                className={inputClass}
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>

            <dl className="space-y-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Commitment</dt>
                <dd className="font-semibold">{formatEur(n)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Fee (0.5%)</dt>
                <dd className="font-semibold">{formatEur(fee)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--color-line)] pt-2">
                <dt className="font-bold text-heading">Total on review</dt>
                <dd className="font-bold text-heading">{formatEur(total)}</dd>
              </div>
            </dl>

            {instrument === "startup" ? (
              <label className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-heading">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={riskAck}
                  onChange={(e) => setRiskAck(e.target.checked)}
                />
                <span>
                  I understand startup commitments are high risk and illiquid.{" "}
                  <strong>I may lose my entire commitment.</strong> Escrow and
                  live ROI tracking are not active in this release.
                </span>
              </label>
            ) : null}

            <PrimaryButton
              onClick={submit}
              disabled={!copy.inScope || n <= 0}
            >
              Record {copy.label.toLowerCase()}
            </PrimaryButton>
          </div>
        </Panel>

        <Panel
          title="Status model"
          description="Design constraints"
          className="lg:col-span-2"
        >
          <ol className="list-decimal space-y-3 pl-4 text-sm text-muted">
            <li>
              <span className="font-semibold text-heading">Draft</span> — not
              saved
            </li>
            <li>
              <span className="font-semibold text-heading">Recorded</span> —
              final in AURIX only
            </li>
            <li>
              <span className="font-semibold text-heading">Cancel requested</span>{" "}
              — support flow
            </li>
            <li>
              Later: submitted to partner → settled / failed
            </li>
          </ol>
          <p className="mt-6 text-xs leading-relaxed text-muted">
            Markets: EU first · Gulf for gold corridors · US later. Retail /
            non-professional by default. No licence name in UI until counsel
            confirms.
          </p>
        </Panel>
      </div>

      <Panel title="Your recorded book" description="Local practice ledger">
        <DataTable
          columns={["When", "Type", "Name", "Amount", "Fee", "Status", ""]}
          empty="No recorded investments yet."
          rows={rows.map((r) => [
            new Date(r.createdAt).toLocaleString(),
            INSTRUMENT_COPY[r.instrument].label,
            r.name,
            formatEur(r.amountEur),
            formatEur(r.feeEur),
            <span key="s" className="capitalize">
              {r.status.replace("_", " ")}
            </span>,
            r.status === "recorded" ? (
              <button
                key="c"
                type="button"
                className="text-xs font-bold text-navy underline"
                onClick={() => {
                  const e = requestCancelRecorded(r.id);
                  if (e) setErr(e);
                  else {
                    setMsg("Cancel requested");
                    refresh();
                  }
                }}
              >
                Request cancel
              </button>
            ) : (
              "—"
            ),
          ])}
        />
      </Panel>
    </AppPage>
  );
}
