export type MarketplaceCategory =
  | "voucher"
  | "physical_gold"
  | "jewelry"
  | "physical_silver"
  | "payback";

export type MarketplaceAvailability = "demo" | "interest" | "information";

export type VendorKind = "voucher_issuer" | "gold_dealer" | "jeweler" | "metals_dealer" | "payback_partner";

export interface MarketplaceVendor {
  id: string;
  slug: string;
  kind: VendorKind;
  name: string;
  city: { en: string; de: string; ar: string };
  blurb: { en: string; de: string; ar: string };
  categories: MarketplaceCategory[];
}

export interface MarketplaceItem {
  id: string;
  vendorId: string;
  category: MarketplaceCategory;
  name: { en: string; de: string; ar: string };
  summary: { en: string; de: string; ar: string };
  priceEurCents: number;
  unitLabel: { en: string; de: string; ar: string };
  metalGrams?: number;
  purity?: string;
  availability: MarketplaceAvailability;
  whoPays: { en: string; de: string; ar: string };
  whoContracts: { en: string; de: string; ar: string };
}

export const MARKETPLACE_CATEGORIES: {
  id: MarketplaceCategory | "all";
  label: { en: string; de: string; ar: string };
}[] = [
  { id: "all", label: { en: "All", de: "Alle", ar: "الكل" } },
  { id: "voucher", label: { en: "Vouchers", de: "Gutscheine", ar: "قسائم" } },
  { id: "physical_gold", label: { en: "Physical gold", de: "Physisches Gold", ar: "ذهب مادي" } },
  { id: "jewelry", label: { en: "Jewelry", de: "Schmuck", ar: "مجوهرات" } },
  { id: "physical_silver", label: { en: "Physical silver", de: "Physisches Silber", ar: "فضة مادية" } },
  { id: "payback", label: { en: "Payback rewards", de: "Payback-Prämien", ar: "مكافآت باي باك" } },
];

/** Illustrative vendors. Not signed AURIX sellers until approved. */
export const MARKETPLACE_VENDORS: MarketplaceVendor[] = [
  {
    id: "vendor-voucher-haus",
    slug: "voucher-haus",
    kind: "voucher_issuer",
    name: "Voucher Haus",
    city: { en: "Munich", de: "München", ar: "ميونخ" },
    blurb: {
      en: "Restricted everyday and gift vouchers for partner spend.",
      de: "Zweckgebundene Alltags- und Geschenkgutscheine für Partnerumsatz.",
      ar: "قسائم يومية وهدايا مقيّدة للإنفاق لدى الشركاء.",
    },
    categories: ["voucher"],
  },
  {
    id: "vendor-munich-gold",
    slug: "munich-gold-dealer",
    kind: "gold_dealer",
    name: "München Goldhandel",
    city: { en: "Munich", de: "München", ar: "ميونخ" },
    blurb: {
      en: "Physical bars and bullion coins. Title and custody stay with the dealer.",
      de: "Physische Barren und Anlagemünzen. Eigentum und Verwahrung bleiben beim Händler.",
      ar: "سبائك وعملات مادية. الملكية والحفظ يبقيان لدى التاجر.",
    },
    categories: ["physical_gold"],
  },
  {
    id: "vendor-isar-jeweler",
    slug: "isar-atelier",
    kind: "jeweler",
    name: "Isar Atelier",
    city: { en: "Munich", de: "München", ar: "ميونخ" },
    blurb: {
      en: "Finished gold jewelry. Making charges and VAT sit with the jeweler.",
      de: "Fertiger Goldschmuck. Fassung und MwSt. liegen beim Juwelier.",
      ar: "مجوهرات ذهب جاهزة. الصياغة والضريبة لدى الصائغ.",
    },
    categories: ["jewelry"],
  },
  {
    id: "vendor-rhein-metals",
    slug: "rhein-metals",
    kind: "metals_dealer",
    name: "Rhein Metals",
    city: { en: "Frankfurt", de: "Frankfurt", ar: "فرانكفورت" },
    blurb: {
      en: "Physical silver bars for collectors and savers.",
      de: "Physische Silberbarren für Sammler und Sparer.",
      ar: "سبائك فضة مادية للهواة والمدخرين.",
    },
    categories: ["physical_silver", "physical_gold"],
  },
  {
    id: "vendor-payback-desk",
    slug: "aurix-payback-desk",
    kind: "payback_partner",
    name: "AURIX Payback Desk",
    city: { en: "Munich", de: "München", ar: "ميونخ" },
    blurb: {
      en: "Illustrative loyalty rewards redeemable for restricted vouchers.",
      de: "Illustrative Treueprämien, einlösbar gegen zweckgebundene Gutscheine.",
      ar: "مكافآت ولاء توضيحية تُستبدل بقسائم مقيّدة.",
    },
    categories: ["payback", "voucher"],
  },
];

export const MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: "v-everyday-25",
    vendorId: "vendor-voucher-haus",
    category: "voucher",
    name: { en: "Everyday voucher €25", de: "Alltagsgutschein 25 €", ar: "قسيمة يومية 25 €" },
    summary: {
      en: "Restricted partner spend for dining, grocery, and daily retail.",
      de: "Zweckgebundener Partnerumsatz für Gastronomie, Lebensmittel und Alltag.",
      ar: "إنفاق مقيّد لدى الشركاء للمطاعم والبقالة والتجزئة اليومية.",
    },
    priceEurCents: 2500,
    unitLabel: { en: "per voucher", de: "pro Gutschein", ar: "لكل قسيمة" },
    availability: "demo",
    whoPays: { en: "Buyer or gift sender", de: "Käufer oder Schenker", ar: "المشتري أو المُهدي" },
    whoContracts: { en: "Voucher Haus", de: "Voucher Haus", ar: "Voucher Haus" },
  },
  {
    id: "v-everyday-50",
    vendorId: "vendor-voucher-haus",
    category: "voucher",
    name: { en: "Everyday voucher €50", de: "Alltagsgutschein 50 €", ar: "قسيمة يومية 50 €" },
    summary: {
      en: "Same restricted network as the €25 code, larger face value.",
      de: "Gleiches Partnernetz wie der 25-€-Code, höherer Nennwert.",
      ar: "نفس شبكة الشركاء المقيّدة بقيمة أعلى.",
    },
    priceEurCents: 5000,
    unitLabel: { en: "per voucher", de: "pro Gutschein", ar: "لكل قسيمة" },
    availability: "demo",
    whoPays: { en: "Buyer or gift sender", de: "Käufer oder Schenker", ar: "المشتري أو المُهدي" },
    whoContracts: { en: "Voucher Haus", de: "Voucher Haus", ar: "Voucher Haus" },
  },
  {
    id: "v-gift-50",
    vendorId: "vendor-voucher-haus",
    category: "voucher",
    name: { en: "Gift voucher €50", de: "Geschenkgutschein 50 €", ar: "قسيمة هدية 50 €" },
    summary: {
      en: "Buy for someone else. Restricted partner spend; recipient is named at checkout.",
      de: "Für eine andere Person kaufen. Zweckgebundener Partnerumsatz; Empfänger wird an der Kasse genannt.",
      ar: "اشترِ لشخص آخر. إنفاق مقيّد لدى الشركاء؛ يُذكر المستلم عند الطلب.",
    },
    priceEurCents: 5000,
    unitLabel: { en: "per gift voucher", de: "pro Geschenkgutschein", ar: "لكل قسيمة هدية" },
    availability: "demo",
    whoPays: { en: "Gift sender", de: "Schenker", ar: "المُهدي" },
    whoContracts: { en: "Voucher Haus", de: "Voucher Haus", ar: "Voucher Haus" },
  },
  {
    id: "v-sachbezug-50",
    vendorId: "vendor-voucher-haus",
    category: "voucher",
    name: { en: "Employer Sachbezug voucher €50", de: "Arbeitgeber-Sachbezug 50 €", ar: "قسيمة ميزة صاحب العمل 50 €" },
    summary: {
      en: "Employer-funded restricted voucher. Counts toward the monthly €50 in-kind limit with other benefits.",
      de: "Arbeitgeberfinanzierter Sachbezug. Zählt mit anderen Benefits zur monatlichen 50-€-Freigrenze.",
      ar: "قسيمة يمولها صاحب العمل. تُحتسب مع المزايا الأخرى ضمن حد 50 € الشهري.",
    },
    priceEurCents: 5000,
    unitLabel: { en: "per employee / month", de: "pro Mitarbeiter / Monat", ar: "لكل موظف / شهر" },
    availability: "interest",
    whoPays: { en: "Employer", de: "Arbeitgeber", ar: "صاحب العمل" },
    whoContracts: { en: "Restricted voucher issuer", de: "Ausgeber zweckgebundener Gutscheine", ar: "مُصدر القسائم المقيّدة" },
  },
  {
    id: "g-bar-1",
    vendorId: "vendor-munich-gold",
    category: "physical_gold",
    name: { en: "1 g gold bar", de: "1 g Goldbarren", ar: "سبيكة ذهب 1 غ" },
    summary: {
      en: "Physical minted bar. Title and custody sit with the dealer after approval — not with AURIX.",
      de: "Physischer Barren. Eigentum und Verwahrung liegen nach Freigabe beim Händler — nicht bei AURIX.",
      ar: "سبيكة مادية. الملكية والحفظ لدى التاجر بعد الاعتماد — وليس لدى AURIX.",
    },
    priceEurCents: 9800,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 1,
    purity: "999.9",
    availability: "interest",
    whoPays: { en: "Adult buyer, own funds", de: "Volljährige Käufer, eigene Mittel", ar: "مشترٍ بالغ بأمواله الخاصة" },
    whoContracts: { en: "München Goldhandel", de: "München Goldhandel", ar: "München Goldhandel" },
  },
  {
    id: "g-bar-5",
    vendorId: "vendor-munich-gold",
    category: "physical_gold",
    name: { en: "5 g gold bar", de: "5 g Goldbarren", ar: "سبيكة ذهب 5 غ" },
    summary: {
      en: "Larger minted bar for personal savings. Delivery minimums and fees apply at the dealer.",
      de: "Größerer Barren für privates Sparen. Liefermindestmengen und Gebühren gelten beim Händler.",
      ar: "سبيكة أكبر للادخار الشخصي. تطبق حدود التسليم والرسوم لدى التاجر.",
    },
    priceEurCents: 48500,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 5,
    purity: "999.9",
    availability: "interest",
    whoPays: { en: "Adult buyer, own funds", de: "Volljährige Käufer, eigene Mittel", ar: "مشترٍ بالغ بأمواله الخاصة" },
    whoContracts: { en: "München Goldhandel", de: "München Goldhandel", ar: "München Goldhandel" },
  },
  {
    id: "g-bar-10",
    vendorId: "vendor-rhein-metals",
    category: "physical_gold",
    name: { en: "10 g gold bar", de: "10 g Goldbarren", ar: "سبيكة ذهب 10 غ" },
    summary: {
      en: "Ten-gram bar from a second metals vendor. Illustrative price only.",
      de: "Zehn-Gramm-Barren eines zweiten Metallhändlers. Nur illustrativer Preis.",
      ar: "سبيكة عشرة غرامات من تاجر معادن ثانٍ. سعر توضيحي فقط.",
    },
    priceEurCents: 96500,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 10,
    purity: "999.9",
    availability: "interest",
    whoPays: { en: "Adult buyer, own funds", de: "Volljährige Käufer, eigene Mittel", ar: "مشترٍ بالغ بأمواله الخاصة" },
    whoContracts: { en: "Rhein Metals", de: "Rhein Metals", ar: "Rhein Metals" },
  },
  {
    id: "g-coin-1oz",
    vendorId: "vendor-munich-gold",
    category: "physical_gold",
    name: { en: "1 oz gold coin", de: "1 oz Goldmünze", ar: "عملة ذهب 1 أونصة" },
    summary: {
      en: "Bullion coin for collection or savings. Premium over spot is illustrative.",
      de: "Anlagemünze für Sammlung oder Sparen. Aufgeld auf den Spot ist illustrativ.",
      ar: "عملة استثمارية للجمع أو الادخار. العلاوة على السعر الفوري توضيحية.",
    },
    priceEurCents: 312000,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 31.103,
    purity: "999.9",
    availability: "interest",
    whoPays: { en: "Adult buyer, own funds", de: "Volljährige Käufer, eigene Mittel", ar: "مشترٍ بالغ بأمواله الخاصة" },
    whoContracts: { en: "München Goldhandel", de: "München Goldhandel", ar: "München Goldhandel" },
  },
  {
    id: "j-chain-8",
    vendorId: "vendor-isar-jeweler",
    category: "jewelry",
    name: { en: "Gold chain, 8 g", de: "Goldkette, 8 g", ar: "سلسلة ذهب 8 غ" },
    summary: {
      en: "Finished jewelry. Making charges and VAT sit with the jeweler, not AURIX.",
      de: "Fertigschmuck. Fassung und MwSt. liegen beim Juwelier, nicht bei AURIX.",
      ar: "مجوهرات جاهزة. أجور الصياغة والضريبة لدى الصائغ وليس لدى AURIX.",
    },
    priceEurCents: 92000,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 8,
    purity: "585",
    availability: "interest",
    whoPays: { en: "Buyer", de: "Käufer", ar: "المشتري" },
    whoContracts: { en: "Isar Atelier", de: "Isar Atelier", ar: "Isar Atelier" },
  },
  {
    id: "j-bracelet",
    vendorId: "vendor-isar-jeweler",
    category: "jewelry",
    name: { en: "Gold bracelet, 12 g", de: "Goldarmband, 12 g", ar: "سوار ذهب 12 غ" },
    summary: {
      en: "Partner jewelry listing for browse and interest. No live checkout.",
      de: "Partner-Schmuckstück zum Ansehen und Vormerken. Kein Live-Checkout.",
      ar: "قطعة شريك للتصفح وإبداء الاهتمام. لا دفع حي.",
    },
    priceEurCents: 134000,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 12,
    purity: "585",
    availability: "interest",
    whoPays: { en: "Buyer", de: "Käufer", ar: "المشتري" },
    whoContracts: { en: "Isar Atelier", de: "Isar Atelier", ar: "Isar Atelier" },
  },
  {
    id: "j-ring",
    vendorId: "vendor-isar-jeweler",
    category: "jewelry",
    name: { en: "Gold ring, 4 g", de: "Goldring, 4 g", ar: "خاتم ذهب 4 غ" },
    summary: {
      en: "Classic band. Size and making charges confirmed by the jeweler later.",
      de: "Klassischer Ring. Größe und Fassung bestätigt später der Juwelier.",
      ar: "خاتم كلاسيكي. المقاس وأجور الصياغة يؤكدها الصائغ لاحقاً.",
    },
    priceEurCents: 41000,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 4,
    purity: "585",
    availability: "interest",
    whoPays: { en: "Buyer", de: "Käufer", ar: "المشتري" },
    whoContracts: { en: "Isar Atelier", de: "Isar Atelier", ar: "Isar Atelier" },
  },
  {
    id: "s-bar-100",
    vendorId: "vendor-rhein-metals",
    category: "physical_silver",
    name: { en: "100 g silver bar", de: "100 g Silberbarren", ar: "سبيكة فضة 100 غ" },
    summary: {
      en: "Physical silver bar for collectors and savers. Demo catalogue only.",
      de: "Physischer Silberbarren für Sammler und Sparer. Nur Demo-Katalog.",
      ar: "سبيكة فضة مادية للهواة والمدخرين. كتالوج تجريبي فقط.",
    },
    priceEurCents: 14500,
    unitLabel: { en: "illustrative", de: "illustrativ", ar: "توضيحي" },
    metalGrams: 100,
    purity: "999",
    availability: "interest",
    whoPays: { en: "Adult buyer, own funds", de: "Volljährige Käufer, eigene Mittel", ar: "مشترٍ بالغ بأمواله الخاصة" },
    whoContracts: { en: "Rhein Metals", de: "Rhein Metals", ar: "Rhein Metals" },
  },
  {
    id: "p-reward-voucher",
    vendorId: "vendor-payback-desk",
    category: "payback",
    name: { en: "Payback reward voucher €10", de: "Payback-Prämiengutschein 10 €", ar: "قسيمة مكافأة باي باك 10 €" },
    summary: {
      en: "Redeem illustrative AURIX Payback points for a restricted partner voucher.",
      de: "Illustrative AURIX-Payback-Punkte gegen einen zweckgebundenen Partnergutschein einlösen.",
      ar: "استبدل نقاط باي باك التوضيحية بقسيمة شريك مقيّدة.",
    },
    priceEurCents: 1000,
    unitLabel: { en: "or 1,000 points", de: "oder 1.000 Punkte", ar: "أو 1000 نقطة" },
    availability: "demo",
    whoPays: { en: "Member points or euro top-up", de: "Mitgliederpunkte oder Euro-Zuzahlung", ar: "نقاط العضو أو دفع تكميلي" },
    whoContracts: { en: "AURIX Payback Desk", de: "AURIX Payback Desk", ar: "AURIX Payback Desk" },
  },
];

export function formatEurCents(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : locale === "ar" ? "ar" : "en-GB", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

export function vendorById(id: string): MarketplaceVendor | undefined {
  return MARKETPLACE_VENDORS.find((v) => v.id === id);
}

export function vendorBySlug(slug: string): MarketplaceVendor | undefined {
  return MARKETPLACE_VENDORS.find((v) => v.slug === slug);
}

export function itemsByCategory(category: MarketplaceCategory | "all"): MarketplaceItem[] {
  if (category === "all") return MARKETPLACE_ITEMS;
  return MARKETPLACE_ITEMS.filter((item) => item.category === category);
}

export function itemsByVendor(vendorId: string): MarketplaceItem[] {
  return MARKETPLACE_ITEMS.filter((item) => item.vendorId === vendorId);
}

export interface CartLine {
  itemId: string;
  qty: number;
  giftTo?: string;
}

export function cartTotals(lines: CartLine[]): {
  itemCount: number;
  totalCents: number;
  byVendor: { vendorId: string; lines: CartLine[]; subtotalCents: number }[];
} {
  const byVendorMap = new Map<string, { lines: CartLine[]; subtotalCents: number }>();
  let itemCount = 0;
  let totalCents = 0;
  for (const line of lines) {
    const item = MARKETPLACE_ITEMS.find((i) => i.id === line.itemId);
    if (!item || line.qty <= 0) continue;
    const lineTotal = item.priceEurCents * line.qty;
    itemCount += line.qty;
    totalCents += lineTotal;
    const bucket = byVendorMap.get(item.vendorId) ?? { lines: [], subtotalCents: 0 };
    bucket.lines.push(line);
    bucket.subtotalCents += lineTotal;
    byVendorMap.set(item.vendorId, bucket);
  }
  return {
    itemCount,
    totalCents,
    byVendor: [...byVendorMap.entries()].map(([vendorId, value]) => ({ vendorId, ...value })),
  };
}
