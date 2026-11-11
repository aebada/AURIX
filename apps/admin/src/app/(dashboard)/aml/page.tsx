"use client";

import { useEffect, useState } from "react";
import { Topbar } from "@/components/Topbar";
import { Card } from "@/components/Card";
import { useAuth } from "@/lib/auth-context";
import { adminApi, type GaaSTransfer } from "@/lib/api";

const MOCK_FLAGS = [
  {
    id: "aml_1",
    type: "sanctions_screen",
    transfer: "xfer_demo_1",
    status: "cleared",
    note: "No hit (practice)",
  },
  {
    id: "aml_2",
    type: "name_mismatch",
    transfer: "xfer_demo_2",
    status: "manual_review",
    note: "Recipient ID name differed on first attempt (practice)",
  },
];

export default function AmlPage() {
  const { token } = useAuth();
  const [transfers, setTransfers] = useState<GaaSTransfer[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    adminApi
      .gaasTransfers(token)
      .then((res) => {
        if (res.transfers && res.transfers.length > 0) {
          setTransfers(res.transfers);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  async function handleDecision(id: string, decision: "cleared" | "rejected") {
    if (!token) return;
    try {
      await adminApi.gaasComplianceDecision(token, id, decision);
      setTransfers((prev) =>
        prev.map((t) => (t.id === id ? { ...t, complianceStatus: decision } : t)),
      );
      setMsg(`Transfer ${id} compliance set to ${decision}.`);
    } catch (e: any) {
      setMsg(`Action failed: ${e.message}`);
    }
  }

  const reviewItems = transfers.filter((t) => t.complianceStatus === "manual_review");

  return (
    <>
      <Topbar title="AML / Screening & Compliance Queue" />
      <main className="flex-1 p-6 lg:p-10">
        {msg && (
          <div className="mb-6 rounded-2xl border border-[var(--color-line)] bg-white p-4 text-sm text-navy shadow-sm">
            {msg}
          </div>
        )}
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-navy">Gold-as-a-Service AML Queue</p>
              <p className="mt-1 text-sm text-muted">
                Transfers ≥20g or flagged by risk engine require manual compliance sign-off before
                partner counter bullion release.
              </p>
            </div>
            {loading && <span className="text-xs text-muted">Loading live cases…</span>}
          </div>

          <div className="mt-6 divide-y divide-[var(--color-line)]">
            {reviewItems.length === 0 && transfers.length === 0 ? (
              MOCK_FLAGS.map((f) => (
                <div key={f.id} className="py-3 text-sm">
                  <p className="font-semibold text-navy">
                    {f.type} · {f.transfer}
                  </p>
                  <p className="text-xs text-muted">
                    {f.status} — {f.note}
                  </p>
                </div>
              ))
            ) : reviewItems.length === 0 ? (
              <p className="py-6 text-sm text-muted">No pending transfers awaiting manual review.</p>
            ) : (
              reviewItems.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-4 text-sm">
                  <div>
                    <p className="font-semibold text-navy">
                      {t.recipientName} ({t.grams}g {t.metal.toUpperCase()})
                    </p>
                    <p className="text-xs text-muted">
                      Corridor: {t.originCountry} → {t.destinationCountry} · Code: {t.redemptionCode} · Status: {t.complianceStatus}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision(t.id, "cleared")}
                      className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Clear & Release
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(t.id, "rejected")}
                      className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Block Transfer
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </main>
    </>
  );
}
