import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  scoreTransactionFraud,
  getPortfolioInsights,
  evaluateGovernanceProposal,
} from "../ai-service-client.js";

describe("Resilient AI Service Client with Circuit-Breaker Fallback (RISK-08)", () => {
  const origUrl = process.env.AI_SERVICE_URL;
  const origToken = process.env.AI_INTERNAL_TOKEN;

  beforeEach(() => {
    delete process.env.AI_SERVICE_URL;
    delete process.env.AI_INTERNAL_TOKEN;
  });

  afterEach(() => {
    if (origUrl !== undefined) process.env.AI_SERVICE_URL = origUrl;
    else delete process.env.AI_SERVICE_URL;
    if (origToken !== undefined) process.env.AI_INTERNAL_TOKEN = origToken;
    else delete process.env.AI_INTERNAL_TOKEN;
  });

  it("falls back to deterministic local rules when AI_SERVICE_URL is unreachable or unconfigured", async () => {
    const score = await scoreTransactionFraud({
      userId: "usr_1",
      asset: "GOLD",
      amountAtomic: 60_000, // > 50,000 BPC (~5g threshold)
      transactionsLast24h: 12,
      isNewRecipient: true,
    });

    expect(score.riskLevel).toBe("high");
    expect(score.riskScore).toBeGreaterThanOrEqual(0.7);
    expect(score.reasons.length).toBeGreaterThan(0);
  });

  it("calculates low risk for normal transactions in local fallback mode", async () => {
    const score = await scoreTransactionFraud({
      userId: "usr_1",
      asset: "GOLD",
      amountAtomic: 5_000,
      transactionsLast24h: 2,
      isNewRecipient: false,
    });

    expect(score.riskLevel).toBe("low");
    expect(score.riskScore).toBeLessThan(0.3);
  });

  it("provides portfolio insights with suggestions in local fallback mode", async () => {
    const insights = await getPortfolioInsights([
      { asset: "FIAT", balance: 500 },
      { asset: "GOLD", balance: 0 },
      { asset: "SILVER", balance: 0 },
    ]);

    expect(insights.summary).toBeDefined();
    expect(insights.suggestions.length).toBeGreaterThan(0);
    expect(insights.suggestions.some((s) => s.includes("gold") || s.includes("silver"))).toBe(true);
  });

  it("enforces constitutional requires_human_approval=true on governance evaluations", async () => {
    const gov = await evaluateGovernanceProposal({
      title: "Test Rebalance",
      description: "Move 10% reserve between vaults",
      affectsReserves: true,
      affectsCompliance: false,
    });

    expect(gov.requiresHumanApproval).toBe(true);
    expect(gov.recommendationScore).toBeDefined();
    expect(gov.recommendation).toBeDefined();
  });
});
