/**
 * Goldmoney adapter seam — NOT_CONFIGURED until env + credentials.
 * Do not call the real partner API from this file.
 */

import type { PreciousMetal } from "../price/types.js";
import type {
  AllocationResult,
  CustodyProvider,
  RedeemResult,
  ReserveReport,
} from "./types.js";

const ERR = "NOT_CONFIGURED";

function refuse(): never {
  throw new Error(
    `${ERR}: CUSTODY_PROVIDER=goldmoney requires signed agreement + sandbox credentials. Mock custody stays default.`,
  );
}

export const goldmoneyStub: CustodyProvider = {
  id: "goldmoney_stub",

  async allocate(_grams: number, _metal?: PreciousMetal): Promise<AllocationResult> {
    refuse();
  },

  async confirmAllocation(_id: string): Promise<AllocationResult> {
    refuse();
  },

  async reportReserves(): Promise<ReserveReport> {
    refuse();
  },

  async redeem(_grams: number, _metal?: PreciousMetal): Promise<RedeemResult> {
    refuse();
  },
};

export function goldmoneyConfigured(): boolean {
  if (process.env.CUSTODY_PROVIDER !== "goldmoney") return false;
  const key = process.env.GOLDMONEY_API_KEY ?? "";
  return key.trim().length > 0;
}
