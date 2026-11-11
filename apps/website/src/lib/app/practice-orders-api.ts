"use client";

/**
 * Client for PHP practice metal orders (quoted → paid → allocated; mint 403).
 * Live site uses /auth/practice-orders.php — no Node backend required.
 */

export type PracticeMetalOrder = {
  id: string;
  status: string;
  metal: string;
  grams: number;
  fiatAmount?: number;
  fiatEur?: number;
  fiatCurrency?: string;
  note?: string;
  custodyAllocationId?: string | null;
  minted?: boolean;
  practice?: boolean;
  liveCustody?: boolean;
  liveVault?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type PracticeOrderResponse = {
  liveMint: false;
  reserveLive: boolean;
  liveCustody: false;
  note?: string;
  order?: PracticeMetalOrder;
  orders?: PracticeMetalOrder[];
  error?: string;
  allocation?: {
    id: string;
    practice: true;
    liveVault: false;
    note?: string;
  };
};

async function call(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data: PracticeOrderResponse }> {
  const res = await fetch(path, {
    credentials: "include",
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as PracticeOrderResponse;
  return { ok: res.ok, status: res.status, data };
}

export async function listPracticeOrders() {
  return call("/auth/practice-orders.php");
}

export async function createPracticeOrder(body: {
  metal: "gold" | "silver";
  grams?: number;
  fiatAmount?: number;
  fiatCurrency?: "EUR" | "USD";
}) {
  return call("/auth/practice-orders.php", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function payPracticeOrder(id: string) {
  return call(`/auth/practice-orders.php?action=pay&id=${encodeURIComponent(id)}`, {
    method: "POST",
    body: "{}",
  });
}

export async function allocatePracticeOrder(id: string) {
  return call(
    `/auth/practice-orders.php?action=allocate&id=${encodeURIComponent(id)}`,
    { method: "POST", body: "{}" },
  );
}

export async function mintPracticeOrder(id: string) {
  return call(`/auth/practice-orders.php?action=mint&id=${encodeURIComponent(id)}`, {
    method: "POST",
    body: "{}",
  });
}

/** Demo path: create → pay → allocate. Mint stays 403. */
export async function runPracticeOrderPath(body: {
  metal: "gold" | "silver";
  fiatAmount: number;
  fiatCurrency?: "EUR" | "USD";
}): Promise<{
  order: PracticeMetalOrder | null;
  mintStatus: number;
  mintError?: string;
  error?: string;
}> {
  const created = await createPracticeOrder(body);
  if (!created.ok || !created.data.order?.id) {
    return { order: null, mintStatus: 0, error: created.data.error ?? "create failed" };
  }
  const id = created.data.order.id;
  const paid = await payPracticeOrder(id);
  if (!paid.ok || !paid.data.order) {
    return { order: created.data.order, mintStatus: 0, error: paid.data.error ?? "pay failed" };
  }
  const allocated = await allocatePracticeOrder(id);
  if (!allocated.ok || !allocated.data.order) {
    return { order: paid.data.order, mintStatus: 0, error: allocated.data.error ?? "allocate failed" };
  }
  const mint = await mintPracticeOrder(id);
  return {
    order: allocated.data.order,
    mintStatus: mint.status,
    mintError: mint.data.error,
  };
}
