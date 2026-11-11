"use client";

import { useEffect, useState } from "react";
import { Topbar } from "@/components/Topbar";
import { Card, RiskBadge } from "@/components/Card";
import { flaggedTransactions as mockFlagged } from "@/lib/mock-data";
import { useAuth } from "@/lib/auth-context";
import { adminApi } from "@/lib/api";

export default function MonitoringPage() {
  const { token } = useAuth();
  const [transactions, setTransactions] = useState<any[]>(mockFlagged);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    adminApi
      .monitoring(token)
      .then((res) => {
        if (res.flaggedTransactions && res.flaggedTransactions.length > 0) {
          setTransactions(
            res.flaggedTransactions.map((t) => ({
              id: t.id,
              user: t.fromUserId ?? "Unknown",
              reason: t.riskReasons?.join("; ") || "Flagged by AI engine",
              amount: `${t.amount} ${t.asset}`,
              riskScore: t.riskScore ?? 0.75,
              status: t.status,
            })),
          );
        }
      })
      .catch(() => {
        // Fall back to mock
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function handleDecision(id: string, decision: "approve" | "reject") {
    if (!token) return;
    try {
      await adminApi.transactionDecision(token, id, decision);
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: decision === "approve" ? "settled" : "rejected" } : t,
        ),
      );
      setMessage(`Transaction ${id} ${decision}d successfully.`);
    } catch (err: any) {
      setMessage(`Action failed: ${err.message}`);
    }
  }

  return (
    <>
      <Topbar title="Transaction Monitoring" />
      <main className="flex-1 p-6 lg:p-10">
        {message && (
          <div className="mb-6 rounded-2xl border border-[var(--color-line)] bg-white p-4 text-sm text-navy shadow-sm">
            {message}
          </div>
        )}
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-navy">Flagged by risk engine</p>
              <p className="mt-1 text-sm text-muted">
                Real-time transaction fraud scoring via services/ai. High-risk transactions are
                held in pending status until compliance approval.
              </p>
            </div>
            {loading && <span className="text-xs text-muted">Loading live alerts…</span>}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-xs uppercase tracking-wider text-muted">
                  <th className="py-2 font-semibold">User</th>
                  <th className="py-2 font-semibold">Reason</th>
                  <th className="py-2 font-semibold">Amount</th>
                  <th className="py-2 font-semibold">Risk</th>
                  <th className="py-2 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-b border-[var(--color-line)] last:border-0">
                    <td className="py-3 font-medium text-navy">{t.user}</td>
                    <td className="py-3 text-muted">{t.reason}</td>
                    <td className="py-3 font-semibold text-navy">{t.amount}</td>
                    <td className="py-3">
                      <RiskBadge score={t.riskScore} />
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                          t.status === "settled"
                            ? "bg-emerald-50 text-emerald-700"
                            : t.status === "rejected"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {t.status ?? "pending"}
                      </span>
                    </td>
                    <td className="py-3">
                      {t.status === "pending" ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecision(t.id, "approve")}
                            className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(t.id, "reject")}
                            className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </>
  );
}
