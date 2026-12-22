import type {
  KreditPartnerCategory,
  KreditPartnerRole,
  KreditSpendAt,
  Metal,
} from "@/lib/app/types";

export const KREDIT_ROLES: {
  id: KreditPartnerRole;
  title: string;
  blurb: string;
}[] = [
  {
    id: "provider",
    title: "Credit provider",
    blurb:
      "Underwrite gold- or silver-backed Kredit lines for customers. Earn the service fee — metal stays locked as collateral.",
  },
  {
    id: "acceptor",
    title: "Accepting merchant",
    blurb:
      "Take Kredit at the till — restaurants, cafés, shops, jewelers. Settlement is practice EUR against the customer’s open line.",
  },
  {
    id: "both",
    title: "Provider + acceptor",
    blurb:
      "Fund lines and accept spend — typical for jewelers and bullion partners with a retail floor.",
  },
];

export const KREDIT_CATEGORIES: {
  id: KreditPartnerCategory;
  label: string;
}[] = [
  { id: "shop", label: "Shop / retail" },
  { id: "restaurant", label: "Restaurant" },
  { id: "cafe", label: "Café" },
  { id: "jeweler", label: "Jeweler / bullion" },
  { id: "merchant", label: "General merchant" },
  { id: "other", label: "Other" },
];

export const KREDIT_SPEND_AT: {
  id: KreditSpendAt;
  label: string;
  hint: string;
}[] = [
  {
    id: "liquidity",
    label: "Wallet liquidity",
    hint: "Draw EUR into your pocket — spend anywhere later",
  },
  {
    id: "any_partner",
    label: "Partner network",
    hint: "Spend at accepting shops, restaurants, merchants",
  },
  {
    id: "transfer",
    label: "Transfers",
    hint: "Move value to family or another wallet",
  },
  {
    id: "business",
    label: "Business use",
    hint: "Working capital against metal you already hold",
  },
];

export const KREDIT_METALS: { id: Metal; label: string; note: string }[] = [
  {
    id: "gold",
    label: "Gold",
    note: "Primary collateral — higher LTV capacity in practice",
  },
  {
    id: "silver",
    label: "Silver",
    note: "Secondary collateral — same 60% LTV rule in practice",
  },
];

export function seedKreditPartners() {
  const now = new Date().toISOString();
  return [
    {
      id: "kp-goldhaus",
      name: "Goldhaus München",
      role: "both" as const,
      category: "jeweler" as const,
      metals: ["gold", "silver"] as Metal[],
      city: "Munich",
      status: "active" as const,
      capacityEur: 50000,
      fundedEur: 0,
      acceptedVolumeEur: 0,
      createdAt: now,
    },
    {
      id: "kp-souk",
      name: "Nile Souk Exchange",
      role: "provider" as const,
      category: "merchant" as const,
      metals: ["gold"] as Metal[],
      city: "Cairo",
      status: "active" as const,
      capacityEur: 25000,
      fundedEur: 0,
      acceptedVolumeEur: 0,
      createdAt: now,
    },
    {
      id: "kp-bistro",
      name: "Café Aurum",
      role: "acceptor" as const,
      category: "cafe" as const,
      metals: ["gold", "silver"] as Metal[],
      city: "Berlin",
      status: "active" as const,
      capacityEur: 0,
      fundedEur: 0,
      acceptedVolumeEur: 0,
      createdAt: now,
    },
    {
      id: "kp-retail",
      name: "Markt Partner Shop",
      role: "acceptor" as const,
      category: "shop" as const,
      metals: ["gold", "silver"] as Metal[],
      city: "Hamburg",
      status: "active" as const,
      capacityEur: 0,
      fundedEur: 0,
      acceptedVolumeEur: 0,
      createdAt: now,
    },
  ];
}
