/**
 * BullionVault adapter seam — NOT_CONFIGURED until env + credentials.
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
    `${ERR}: CUSTODY_PROVIDER=bullionvault requires signed agreement + sandbox credentials. Mock custody stays default.`,
  );
}

export const bullionVaultStub: CustodyProvider = {
  id: "bullionvault_stub",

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

/** True only when founder explicitly selects BullionVault AND credentials exist. */
export function bullionVaultConfigured(): boolean {
  if (process.env.CUSTODY_PROVIDER !== "bullionvault") return false;
  const key =
    process.env.BULLIONVAULT_API_KEY ??
    process.env.BULLIONVAULT_USERNAME ??
    "";
  return key.trim().length > 0;
}
