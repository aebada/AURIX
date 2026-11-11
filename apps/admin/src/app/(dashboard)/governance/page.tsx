"use client";

import { useEffect, useState } from "react";
import { Topbar } from "@/components/Topbar";
import { Card, StatusBadge } from "@/components/Card";
import { governanceProposals as mockProposals } from "@/lib/mock-data";
import { useAuth } from "@/lib/auth-context";
import { adminApi, type GovernanceProposal } from "@/lib/api";

export default function GovernancePage() {
  const { token } = useAuth();
  const [proposals, setProposals] = useState<any[]>(mockProposals);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    adminApi
      .governanceProposals(token)
      .then((res) => {
        if (res.proposals && res.proposals.length > 0) {
          setProposals(
            res.proposals.map((p) => ({
              id: p.id,
              title: p.title,
              description: p.description,
              aiRecommendation: p.recommendation,
              aiScore: p.recommendationScore,
              status: p.status,
              notes: p.notes,
            })),
          );
        }
      })
      .catch(() => {
        // Fall back to mock
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function handleVote(id: string, decision: "approved" | "rejected") {
    if (!token) return;
    try {
      await adminApi.voteProposal(token, id, decision);
      setProposals((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: decision } : p)),
      );
      setActionMsg(`Proposal ${id} was ${decision}.`);
    } catch (err: any) {
      setActionMsg(`Vote failed: ${err.message}`);
    }
  }

  return (
    <>
      <Topbar title="AI Governance" />
      <main className="flex-1 p-6 lg:p-10">
        {actionMsg && (
          <div className="mb-6 rounded-2xl border border-[var(--color-line)] bg-white p-4 text-sm text-navy shadow-sm">
            {actionMsg}
          </div>
        )}
        <Card className="mb-6 border-gold/30">
          <p className="text-sm font-bold text-navy">A hard rule, not a detail</p>
          <p className="mt-1 text-sm text-muted">
            AI can recommend and score proposals, but final approval for
            funds, allocations, reserve logic, and compliance changes
            always requires a human decision here. See
            docs/PRODUCT_PLAN.md section 4.
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-navy">Proposals awaiting review</p>
            {loading && <span className="text-xs text-muted">Loading live proposals…</span>}
          </div>
          <div className="mt-4 divide-y divide-[var(--color-line)]">
            {proposals.map((p) => (
              <div key={p.id} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-navy">{p.title}</p>
                    {p.description && <p className="mt-0.5 text-xs text-muted">{p.description}</p>}
                    <p className="mt-1 text-xs text-muted">
                      AI recommendation: {p.aiRecommendation} (score {(p.aiScore ?? 0.5).toFixed(2)})
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                {p.status === "open" && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleVote(p.id, "approved")}
                      className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(p.id, "rejected")}
                      className="rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </main>
    </>
  );
}
