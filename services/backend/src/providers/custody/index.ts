import { bullionVaultConfigured, bullionVaultStub } from "./bullionvault.stub.js";
import { goldmoneyConfigured, goldmoneyStub } from "./goldmoney.stub.js";
import { mockCustodyProvider } from "./mock-custody-provider.js";
import type { CustodyProvider } from "./types.js";

export type {
  AllocationResult,
  AllocationStatus,
  CustodyProvider,
  RedeemResult,
  ReserveReport,
} from "./types.js";
export { mockCustodyProvider } from "./mock-custody-provider.js";
export { bullionVaultStub, bullionVaultConfigured } from "./bullionvault.stub.js";
export { goldmoneyStub, goldmoneyConfigured } from "./goldmoney.stub.js";

const UNSIGNED_NOTE =
  "No signed allocated-platform or London vault agreement is wired. Live BullionVault / Goldmoney / Brink’s adapters are not enabled.";

/**
 * Named Phase B placeholder. Same practice behaviour as mock — never
 * calls a vendor. Flip only after a signed custody contract.
 */
export const unsignedAllocatedPlatformStub: CustodyProvider = {
  ...mockCustodyProvider,
  id: "unsigned_allocated_platform_stub",
  async redeem(grams, metal) {
    const result = await mockCustodyProvider.redeem(grams, metal);
    return { ...result, note: UNSIGNED_NOTE };
  },
};

/**
 * Default: mock practice custody.
 * If CUSTODY_PROVIDER=bullionvault|goldmoney without credentials → stub throws NOT_CONFIGURED
 * (so misconfig fails loudly instead of silently calling a vendor).
 * Live partner adapters are never returned until a signed agreement + founder OK.
 */
export function getCustodyProvider(): CustodyProvider {
  const which = (process.env.CUSTODY_PROVIDER ?? "mock").toLowerCase().trim();
  if (which === "bullionvault") {
    if (!bullionVaultConfigured()) return bullionVaultStub;
    // Credentials present but live adapter not implemented — still refuse live calls.
    return bullionVaultStub;
  }
  if (which === "goldmoney") {
    if (!goldmoneyConfigured()) return goldmoneyStub;
    return goldmoneyStub;
  }
  return mockCustodyProvider;
}

const PRACTICE_CUSTODY_IDS = new Set([
  "mock",
  "unsigned_allocated_platform_stub",
  "bullionvault_stub",
  "goldmoney_stub",
]);

/**
 * Safety invariant: RESERVE_LIVE=true must NEVER execute allocations against
 * mock or unsigned stub custody providers.
 */
export function assertLiveCustodyReady(reserveLive: boolean, provider: CustodyProvider): void {
  if (reserveLive && PRACTICE_CUSTODY_IDS.has(provider.id)) {
    throw new Error(
      `LIVE_CUSTODY_REQUIRED: RESERVE_LIVE=true cannot allocate with practice/stub custody provider (${provider.id})`,
    );
  }
}
