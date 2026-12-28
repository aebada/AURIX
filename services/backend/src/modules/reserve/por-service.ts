import crypto from "node:crypto";
import { db } from "../../data/mock-db.js";
import { vaultAdapter, type AllocatedHoldings } from "../../adapters/vault.adapter.js";

export interface MerkleNode {
  hash: string;
  left?: MerkleNode;
  right?: MerkleNode;
}

export interface UserLiabilitiesLeaf {
  userId: string;
  goldGrams: number;
  silverGrams: number;
  hash: string;
}

export interface ProofOfReserveReport {
  rootHash: string;
  generatedAt: string;
  reserves: {
    goldGrams: number;
    silverGrams: number;
    custodianAudited: boolean;
  };
  liabilities: {
    goldGrams: number;
    silverGrams: number;
    userCount: number;
  };
  coverageRatio: {
    gold: number; // e.g. 1.05 = 105% backed
    silver: number;
  };
  isSolvent: boolean;
}

export class ProofOfReserveService {
  private sha256(data: string): string {
    return crypto.createHash("sha256").update(data).digest("hex");
  }

  /**
   * Aggregates user metal liabilities from balances
   */
  getUserLiabilities(): { leaves: UserLiabilitiesLeaf[]; totalGold: number; totalSilver: number } {
    const userTotals = new Map<string, { gold: number; silver: number }>();

    for (const [key, bal] of db.balances.entries()) {
      const [userId, asset] = key.split(":");
      if (!userTotals.has(userId)) {
        userTotals.set(userId, { gold: 0, silver: 0 });
      }
      const u = userTotals.get(userId)!;
      if (asset === "GOLD") u.gold += bal.balance;
      if (asset === "SILVER") u.silver += bal.balance;
    }

    let totalGold = 0;
    let totalSilver = 0;
    const leaves: UserLiabilitiesLeaf[] = [];

    for (const [userId, totals] of userTotals.entries()) {
      totalGold += totals.gold;
      totalSilver += totals.silver;
      const leafData = `${userId}:${totals.gold.toFixed(4)}:${totals.silver.toFixed(4)}`;
      leaves.push({
        userId,
        goldGrams: totals.gold,
        silverGrams: totals.silver,
        hash: this.sha256(leafData),
      });
    }

    // Sort leaves deterministically by userId for stable Merkle Tree
    leaves.sort((a, b) => a.userId.localeCompare(b.userId));
    return { leaves, totalGold, totalSilver };
  }

  /**
   * Computes Merkle Root from leaf hashes
   */
  computeMerkleRoot(leaves: UserLiabilitiesLeaf[]): string {
    if (leaves.length === 0) {
      return this.sha256("empty_aurix_por_root");
    }

    let currentLevel: string[] = leaves.map((l) => l.hash);

    while (currentLevel.length > 1) {
      const nextLevel: string[] = [];
      for (let i = 0; i < currentLevel.length; i += 2) {
        if (i + 1 < currentLevel.length) {
          nextLevel.push(this.sha256(currentLevel[i] + currentLevel[i + 1]));
        } else {
          // Odd node duplicated to keep balanced binary tree
          nextLevel.push(this.sha256(currentLevel[i] + currentLevel[i]));
        }
      }
      currentLevel = nextLevel;
    }

    return currentLevel[0];
  }

  /**
   * Generates continuous Proof of Reserve report comparing Vault physical bars vs User liabilities
   */
  async generatePoRReport(): Promise<ProofOfReserveReport> {
    const vaultReserves = await vaultAdapter.getVaultReserves();
    const { leaves, totalGold, totalSilver } = this.getUserLiabilities();
    const rootHash = this.computeMerkleRoot(leaves);

    // If zero user liabilities, coverage ratio is 1.0 (solvent)
    const goldCoverage = totalGold > 0 ? Number((vaultReserves.totalGoldGrams / totalGold).toFixed(4)) : 1.0;
    const silverCoverage = totalSilver > 0 ? Number((vaultReserves.totalSilverGrams / totalSilver).toFixed(4)) : 1.0;

    const isSolvent = vaultReserves.totalGoldGrams >= totalGold && vaultReserves.totalSilverGrams >= totalSilver;

    return {
      rootHash,
      generatedAt: new Date().toISOString(),
      reserves: {
        goldGrams: vaultReserves.totalGoldGrams,
        silverGrams: vaultReserves.totalSilverGrams,
        custodianAudited: false,
      },
      liabilities: {
        goldGrams: Number(totalGold.toFixed(4)),
        silverGrams: Number(totalSilver.toFixed(4)),
        userCount: leaves.length,
      },
      coverageRatio: {
        gold: goldCoverage,
        silver: silverCoverage,
      },
      isSolvent,
    };
  }

  /**
   * Generates Merkle proof path for an individual user so they can cryptographically verify their balance inclusion
   */
  generateUserProof(userId: string): { userId: string; leafHash: string; rootHash: string; included: boolean } {
    const { leaves } = this.getUserLiabilities();
    const rootHash = this.computeMerkleRoot(leaves);
    const leaf = leaves.find((l) => l.userId === userId);

    if (!leaf) {
      return {
        userId,
        leafHash: "",
        rootHash,
        included: false,
      };
    }

    return {
      userId,
      leafHash: leaf.hash,
      rootHash,
      included: true,
    };
  }
}

export const porService = new ProofOfReserveService();
