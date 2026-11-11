import crypto from "node:crypto";

export interface VaultBar {
  serialNumber: string;
  metal: "GOLD" | "SILVER";
  fineness: number; // e.g. 0.9999
  grossWeightGrams: number;
  netWeightGrams: number;
  vaultLocation: string; // e.g. "Zurich FreePort", "London Brinks", "Dubai DMCC"
  custodian: string;
  auditDate: string;
}

export interface AllocatedHoldings {
  totalGoldGrams: number;
  totalSilverGrams: number;
  bars: VaultBar[];
  lastAuditedAt: string;
}

export class VaultAdapter {
  private bars: VaultBar[] = [
    {
      serialNumber: "CH-ZRH-9999-001",
      metal: "GOLD",
      fineness: 0.9999,
      grossWeightGrams: 1000.0,
      netWeightGrams: 999.9,
      vaultLocation: "Zurich FreePort",
      custodian: "Loomis International",
      auditDate: new Date().toISOString(),
    },
    {
      serialNumber: "CH-ZRH-9999-002",
      metal: "GOLD",
      fineness: 0.9999,
      grossWeightGrams: 1000.0,
      netWeightGrams: 999.9,
      vaultLocation: "Zurich FreePort",
      custodian: "Loomis International",
      auditDate: new Date().toISOString(),
    },
    {
      serialNumber: "AE-DXB-9999-001",
      metal: "GOLD",
      fineness: 0.9999,
      grossWeightGrams: 500.0,
      netWeightGrams: 499.95,
      vaultLocation: "Dubai DMCC",
      custodian: "Brinks Global Services",
      auditDate: new Date().toISOString(),
    },
    {
      serialNumber: "UK-LON-9990-001",
      metal: "SILVER",
      fineness: 0.999,
      grossWeightGrams: 31103.5, // 1000 oz
      netWeightGrams: 31072.4,
      vaultLocation: "London Brinks",
      custodian: "Brinks Global Services",
      auditDate: new Date().toISOString(),
    },
  ];

  async getVaultReserves(): Promise<AllocatedHoldings> {
    const totalGoldGrams = this.bars
      .filter((b) => b.metal === "GOLD")
      .reduce((sum, b) => sum + b.netWeightGrams, 0);

    const totalSilverGrams = this.bars
      .filter((b) => b.metal === "SILVER")
      .reduce((sum, b) => sum + b.netWeightGrams, 0);

    return {
      totalGoldGrams,
      totalSilverGrams,
      bars: [...this.bars],
      lastAuditedAt: new Date().toISOString(),
    };
  }

  async verifyBarSerial(serial: string): Promise<VaultBar | null> {
    const found = this.bars.find((b) => b.serialNumber.toLowerCase() === serial.toLowerCase().trim());
    return found || null;
  }
}

export const vaultAdapter = new VaultAdapter();
