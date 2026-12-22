import type { VoucherAudience, VoucherSpendAt, VoucherUnit } from "@/lib/app/types";

export const VOUCHER_AUDIENCES: {
  id: VoucherAudience;
  title: string;
  blurb: string;
}[] = [
  {
    id: "individual",
    title: "Individuals & gifts",
    blurb:
      "Buy a Revolution Voucher for yourself — or send it as a gift. One code, spend at any accepting partner.",
  },
  {
    id: "employee",
    title: "Employees",
    blurb:
      "Book gold coins or EUR vouchers from your employer benefit — then spend at restaurants, cafés, shops, and online partners.",
  },
  {
    id: "business",
    title: "Business",
    blurb:
      "Issue staff bonuses, client gifts, or team perks that work across the AURIX partner network — not one closed marketplace.",
  },
];

export const VOUCHER_SPEND_AT: {
  id: VoucherSpendAt;
  label: string;
  examples: string;
}[] = [
  {
    id: "any_partner",
    label: "Any accepting partner",
    examples: "Restaurants · cafés · supermarkets · online shops",
  },
  {
    id: "restaurant",
    label: "Restaurants",
    examples: "Dining, takeaway counters, hotel restaurants",
  },
  {
    id: "cafe",
    label: "Cafés & coffee",
    examples: "Coffee bars, bakeries, juice bars",
  },
  {
    id: "supermarket",
    label: "Supermarkets",
    examples: "Grocery and everyday retail partners",
  },
  {
    id: "online",
    label: "Online shops",
    examples: "Partner e‑commerce checkouts",
  },
];

export const VOUCHER_UNITS: {
  id: VoucherUnit;
  label: string;
  hint: string;
}[] = [
  {
    id: "eur",
    label: "EUR voucher",
    hint: "Cash-value code for partner spend",
  },
  {
    id: "gold_bpc",
    label: "Gold coins (BPC)",
    hint: "Book AURIX coins — 1 BPC = 0.0001 g gold",
  },
];

export function spendAtLabel(id: VoucherSpendAt | undefined) {
  return VOUCHER_SPEND_AT.find((s) => s.id === (id ?? "any_partner"))?.label ?? "Any partner";
}

export function audienceLabel(id: VoucherAudience | undefined) {
  return VOUCHER_AUDIENCES.find((a) => a.id === (id ?? "individual"))?.title ?? "Individual";
}
