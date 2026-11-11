import { describe, it, expect, afterEach } from "vitest";
import {
  getCustodyProvider,
  mockCustodyProvider,
  bullionVaultStub,
  goldmoneyStub,
  unsignedAllocatedPlatformStub,
} from "../index.js";

describe("London Connectors — Task 4 CustodyProvider Seam & Stubs", () => {
  const origProvider = process.env.CUSTODY_PROVIDER;
  afterEach(() => {
    if (origProvider === undefined) delete process.env.CUSTODY_PROVIDER;
    else process.env.CUSTODY_PROVIDER = origProvider;
  });

  it("defaults to mockCustodyProvider with practice: true, liveVault: false, and refused redeem", async () => {
    delete process.env.CUSTODY_PROVIDER;
    const custody = getCustodyProvider();
    expect(custody.id).toBe(mockCustodyProvider.id);

    const alloc = await custody.allocate(1.25, "gold");
    expect(alloc.practice).toBe(true);
    expect(alloc.liveVault).toBe(false);
    expect(alloc.status).toBe("pending");

    const confirmed = await custody.confirmAllocation(alloc.id);
    expect(confirmed.status).toBe("confirmed");
    expect(confirmed.practice).toBe(true);
    expect(confirmed.liveVault).toBe(false);

    const reserves = await custody.reportReserves();
    expect(reserves.practice).toBe(true);
    expect(reserves.liveVault).toBe(false);

    const redeem = await custody.redeem(1.25, "gold");
    expect(redeem.refused).toBe(true);
    expect(redeem.liveVault).toBe(false);
  });

  it("throws NOT_CONFIGURED when CUSTODY_PROVIDER is bullionvault or goldmoney", async () => {
    process.env.CUSTODY_PROVIDER = "bullionvault";
    expect(getCustodyProvider().id).toBe(bullionVaultStub.id);
    await expect(getCustodyProvider().allocate(1, "gold")).rejects.toThrow(/NOT_CONFIGURED/);

    process.env.CUSTODY_PROVIDER = "goldmoney";
    expect(getCustodyProvider().id).toBe(goldmoneyStub.id);
    await expect(getCustodyProvider().reportReserves()).rejects.toThrow(/NOT_CONFIGURED/);
  });

  it("provides unsignedAllocatedPlatformStub with practice behaviour", async () => {
    const r = await unsignedAllocatedPlatformStub.redeem(0.5, "silver");
    expect(r.refused).toBe(true);
    expect(r.note).toMatch(/No signed allocated-platform/i);
  });
});
