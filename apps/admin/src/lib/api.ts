// Thin client for services/backend. Base URL is configurable so the admin
// portal can point at a locally-run backend during development or a
// deployed one later — see .env.example.

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export type Role = "user" | "support" | "admin" | "super_admin";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  role: Role;
  createdAt: string;
}

export interface Transaction {
  id: string;
  type: "buy" | "sell" | "transfer" | "deposit" | "withdrawal";
  fromUserId?: string;
  toUserId?: string;
  asset: "GOLD" | "SILVER" | "FIAT";
  amount: number;
  fee: number;
  status: "pending" | "settled" | "failed" | "rejected";
  partnerReference?: string;
  createdAt: string;
  riskScore?: number;
  riskLevel?: "low" | "medium" | "high";
  riskReasons?: string[];
}

export interface MonitoringResponse {
  flaggedTransactions: Transaction[];
  summary: {
    flaggedCount: number;
    reserveStatus: string;
    totalAuditedGrams?: number;
  };
}

export interface GovernanceProposal {
  id: string;
  title: string;
  description: string;
  affectsReserves: boolean;
  affectsCompliance: boolean;
  recommendationScore: number;
  recommendation: string;
  requiresHumanApproval: true;
  notes: string[];
  status: "open" | "approved" | "rejected";
  createdAt: string;
}

export interface GaaSTransfer {
  id: string;
  metal: "gold" | "silver";
  grams: number;
  fulfillment: string;
  originCountry: string;
  destinationCountry: string;
  locationId: string;
  locationName?: string;
  recipientName: string;
  recipientPhone: string;
  complianceStatus: "cleared" | "manual_review" | "rejected";
  redemptionCode: string;
  status: "paid" | "ready" | "completed" | "cancelled";
  createdAt: string;
}

export const adminApi = {
  users: (token: string) => request<{ users: AdminUser[] }>("/admin/users", {}, token),
  transactions: (token: string) =>
    request<{ transactions: Transaction[] }>("/admin/transactions", {}, token),
  kycQueue: (token: string) =>
    request<{ pending: { id: string; email: string; fullName: string }[] }>(
      "/admin/kyc-queue",
      {},
      token,
    ),
  kycDecision: (token: string, userId: string, decision: "verified" | "rejected") =>
    request<{ id: string; kycStatus: string }>(
      `/admin/kyc/${userId}/decision`,
      { method: "POST", body: JSON.stringify({ decision }) },
      token,
    ),
  setRole: (token: string, userId: string, role: Role) =>
    request<{ id: string; role: Role }>(
      `/admin/users/${userId}/role`,
      { method: "POST", body: JSON.stringify({ role }) },
      token,
    ),
  monitoring: (token: string) =>
    request<MonitoringResponse>("/admin/monitoring", {}, token),
  transactionDecision: (token: string, txnId: string, decision: "approve" | "reject") =>
    request<{ transaction: Transaction }>(
      `/admin/transactions/${txnId}/decision`,
      { method: "POST", body: JSON.stringify({ decision }) },
      token,
    ),
  governanceProposals: (token: string) =>
    request<{ proposals: GovernanceProposal[] }>("/admin/governance/proposals", {}, token),
  createProposal: (
    token: string,
    proposal: {
      title: string;
      description: string;
      affectsReserves?: boolean;
      affectsCompliance?: boolean;
    },
  ) =>
    request<{ proposal: GovernanceProposal }>(
      "/admin/governance/proposals",
      { method: "POST", body: JSON.stringify(proposal) },
      token,
    ),
  voteProposal: (token: string, id: string, decision: "approved" | "rejected") =>
    request<{ proposal: GovernanceProposal }>(
      `/admin/governance/proposals/${id}/vote`,
      { method: "POST", body: JSON.stringify({ decision }) },
      token,
    ),
  gaasTransfers: (token: string) =>
    request<{ transfers: GaaSTransfer[] }>("/admin/gaas/transfers", {}, token),
  gaasComplianceDecision: (token: string, transferId: string, decision: "cleared" | "rejected") =>
    request<{ transfer: GaaSTransfer }>(
      `/admin/gaas/transfers/${transferId}/compliance`,
      { method: "POST", body: JSON.stringify({ decision }) },
      token,
    ),
  gaasApplicationDecision: (token: string, appId: string, decision: "approved" | "rejected") =>
    request<{ application: any }>(
      `/admin/gaas/applications/${appId}/decision`,
      { method: "POST", body: JSON.stringify({ decision }) },
      token,
    ),
  gaasSettings: (token: string) =>
    request<{ settings: any }>("/admin/gaas/settings", {}, token),
};
