import { describe, it, expect } from "vitest";
import {
  db,
  assertPracticeMintGated,
  assertReserveLedgerWriteGated,
  createMetalOrder,
  updateMetalOrder,
} from "../../../data/mock-db.js";

describe("London Connectors — Task 1 & 6 Honesty & Schema Gates", () => {
  it("keeps RESERVE_LIVE false by default in featureFlags", () => {
    expect(db.featureFlags.RESERVE_LIVE).toBe(false);
  });

  it("throws when attempting to transition MetalOrder to minted or settled", () => {
    expect(() => assertPracticeMintGated("minted")).toThrow(/RESERVE_LIVE/i);
    expect(() => assertPracticeMintGated("settled")).toThrow(/RESERVE_LIVE/i);
    const order = createMetalOrder({
      userId: "usr_demo",
      metal: "gold",
      grams: 0.25,
      fiatAmount: 20,
      fiatCurrency: "EUR",
      quoteId: "quote_mock",
    });
    expect(order.minted).toBe(false);
    expect(order.practice).toBe(true);
    expect(() => updateMetalOrder(order.id, { status: "minted" })).toThrow(/gated/i);
  });

  it("blocks runtime writes to ReserveLedgerEntry while RESERVE_LIVE=false (Task 6)", () => {
    expect(() => assertReserveLedgerWriteGated()).toThrow(/RESERVE_LIVE/i);
  });
});
