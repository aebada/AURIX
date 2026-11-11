/**
 * Resilient client for internal services/ai calls with automatic
 * circuit-breaker fallback to deterministic rule-based evaluation (RISK-08).
 */

export interface FraudScoreInput {
  userId: string;
  asset: "GOLD" | "SILVER" | "FIAT";
  amountAtomic: number;
  transactionsLast24h?: number;
  isNewRecipient?: boolean;
}

export interface FraudScoreResult {
  riskScore: number;
  riskLevel: "low" | "medium" | "high";
  reasons: string[];
  evaluatedBy: "services/ai" | "circuit_breaker_fallback";
}

export interface PortfolioBalanceItem {
  asset: string;
  balance: number;
}

export interface PortfolioInsightsResult {
  summary: string;
  suggestions: string[];
  evaluatedBy: "services/ai" | "circuit_breaker_fallback";
}

export interface GovernanceEvalInput {
  title: string;
  description: string;
  affectsReserves?: boolean;
  affectsCompliance?: boolean;
}

export interface GovernanceEvalResult {
  recommendationScore: number;
  recommendation: string;
  requiresHumanApproval: true; // Non-negotiable constitutional invariant
  notes: string[];
  evaluatedBy: "services/ai" | "circuit_breaker_fallback";
}

const LARGE_AMOUNT_THRESHOLDS: Record<string, number> = {
  GOLD: 50_000, // atomic units (5g)
  SILVER: 500_000, // atomic units (50g)
  FIAT: 5_000, // minor units ($50)
};

function fallbackFraudScore(input: FraudScoreInput): FraudScoreResult {
  let score = 0.0;
  const reasons: string[] = [];

  const threshold = LARGE_AMOUNT_THRESHOLDS[input.asset] ?? 50_000;
  if (input.amountAtomic > threshold) {
    score += 0.35;
    reasons.push("Amount exceeds typical threshold for this asset");
  }

  const velocity = input.transactionsLast24h ?? 0;
  if (velocity > 10) {
    score += 0.3;
    reasons.push("High transaction velocity in the last 24 hours");
  }

  if (input.isNewRecipient) {
    score += 0.15;
    reasons.push("First transaction to this recipient");
  }

  score = Math.min(score, 1.0);
  const level: "low" | "medium" | "high" =
    score < 0.3 ? "low" : score < 0.7 ? "medium" : "high";

  if (reasons.length === 0) {
    reasons.push("No anomaly signals detected");
  }

  return {
    riskScore: Number(score.toFixed(2)),
    riskLevel: level,
    reasons,
    evaluatedBy: "circuit_breaker_fallback",
  };
}

function fallbackPortfolioInsights(balances: PortfolioBalanceItem[]): PortfolioInsightsResult {
  const total = balances.reduce((acc, b) => acc + b.balance, 0);
  const suggestions: string[] = [];

  if (total === 0) {
    return {
      summary: "No balances yet — fund your wallet to get personalized insights.",
      suggestions: ["Top up your fiat wallet", "Set a savings goal"],
      evaluatedBy: "circuit_breaker_fallback",
    };
  }

  const fiat = balances.find((b) => b.asset === "FIAT")?.balance ?? 0;
  const gold = balances.find((b) => b.asset === "GOLD")?.balance ?? 0;
  const silver = balances.find((b) => b.asset === "SILVER")?.balance ?? 0;

  const fiatShare = total > 0 ? fiat / total : 0;
  if (fiatShare > 0.7) {
    suggestions.push(
      "Most of your balance is sitting in fiat — consider moving some into gold or silver savings.",
    );
  }
  if (gold === 0 && silver === 0) {
    suggestions.push("You haven't started a gold or silver position yet.");
  }
  if (gold > 0 && silver === 0) {
    suggestions.push("Consider diversifying part of your metal holdings into silver.");
  }
  if (suggestions.length === 0) {
    suggestions.push("Your portfolio looks reasonably balanced.");
  }

  return {
    summary: `Total portfolio value across tracked assets: ${total.toFixed(2)} units.`,
    suggestions,
    evaluatedBy: "circuit_breaker_fallback",
  };
}

function fallbackGovernanceEval(input: GovernanceEvalInput): GovernanceEvalResult {
  let score = 0.5;
  const notes: string[] = [];

  if (input.affectsReserves) {
    score -= 0.2;
    notes.push("Proposal affects reserve logic — requires elevated review");
  }
  if (input.affectsCompliance) {
    score -= 0.2;
    notes.push("Proposal affects compliance rules — requires legal/compliance sign-off");
  }

  score = Math.max(0.0, Math.min(1.0, score));
  const recommendation =
    score >= 0.5 ? "Favorable, standard review" : "Needs additional scrutiny before a vote";

  notes.push("AI recommendations never auto-execute — a human must approve this action.");

  return {
    recommendationScore: Number(score.toFixed(2)),
    recommendation,
    requiresHumanApproval: true,
    notes,
    evaluatedBy: "circuit_breaker_fallback",
  };
}

function getAiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = process.env.AI_INTERNAL_TOKEN;
  if (token) {
    headers["X-Internal-Token"] = token;
  }
  return headers;
}

export async function scoreTransactionFraud(input: FraudScoreInput): Promise<FraudScoreResult> {
  const aiUrl = process.env.AI_SERVICE_URL;
  if (!aiUrl) {
    return fallbackFraudScore(input);
  }

  try {
    const res = await fetch(`${aiUrl}/fraud/score-transaction`, {
      method: "POST",
      headers: getAiHeaders(),
      body: JSON.stringify({
        user_id: input.userId,
        asset: input.asset,
        amount: input.amountAtomic,
        transactions_last_24h: input.transactionsLast24h ?? 0,
        is_new_recipient: Boolean(input.isNewRecipient),
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      return fallbackFraudScore(input);
    }

    const data = (await res.json()) as any;
    return {
      riskScore: Number(data.risk_score),
      riskLevel: data.risk_level,
      reasons: data.reasons ?? [],
      evaluatedBy: "services/ai",
    };
  } catch {
    return fallbackFraudScore(input);
  }
}

export async function getPortfolioInsights(
  balances: PortfolioBalanceItem[],
): Promise<PortfolioInsightsResult> {
  const aiUrl = process.env.AI_SERVICE_URL;
  if (!aiUrl) {
    return fallbackPortfolioInsights(balances);
  }

  try {
    const res = await fetch(`${aiUrl}/insights/portfolio`, {
      method: "POST",
      headers: getAiHeaders(),
      body: JSON.stringify({
        balances: balances.map((b) => ({ asset: b.asset, balance: b.balance })),
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      return fallbackPortfolioInsights(balances);
    }

    const data = (await res.json()) as any;
    return {
      summary: data.summary,
      suggestions: data.suggestions ?? [],
      evaluatedBy: "services/ai",
    };
  } catch {
    return fallbackPortfolioInsights(balances);
  }
}

export async function evaluateGovernanceProposal(
  input: GovernanceEvalInput,
): Promise<GovernanceEvalResult> {
  const aiUrl = process.env.AI_SERVICE_URL;
  if (!aiUrl) {
    return fallbackGovernanceEval(input);
  }

  try {
    const res = await fetch(`${aiUrl}/governance/evaluate-proposal`, {
      method: "POST",
      headers: getAiHeaders(),
      body: JSON.stringify({
        title: input.title,
        description: input.description,
        affects_reserves: Boolean(input.affectsReserves),
        affects_compliance: Boolean(input.affectsCompliance),
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      return fallbackGovernanceEval(input);
    }

    const data = (await res.json()) as any;
    return {
      recommendationScore: Number(data.recommendation_score),
      recommendation: data.recommendation,
      requiresHumanApproval: true, // Always enforced true regardless of upstream
      notes: data.notes ?? [],
      evaluatedBy: "services/ai",
    };
  } catch {
    return fallbackGovernanceEval(input);
  }
}
