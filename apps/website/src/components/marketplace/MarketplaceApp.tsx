"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_ITEMS,
  MARKETPLACE_VENDORS,
  cartTotals,
  formatEurCents,
  itemsByCategory,
  vendorById,
  type CartLine,
  type MarketplaceCategory,
} from "@/lib/marketplace";

const COPY = {
  en: {
    eyebrow: "AURIX Marketplace",
    title: "Vouchers, physical gold, jewelry — from independent vendors.",
    description:
      "A multivendor catalogue. Each listing names the seller. AURIX does not take payment, hold metal, or fulfil orders in this release. Demo carts stay in this browser.",
    vendors: "Vendors",
    catalog: "Catalogue",
    cart: "Demo cart",
    add: "Add to cart",
    buy: "Buy voucher",
    interest: "Register interest",
    empty: "Cart is empty.",
    checkout: "Review demo order",
    split: "Orders split by vendor. No live payment is taken.",
    contact: "Email tina.r@example.net to register interest. Forms stay off until persistent delivery is approved.",
    pays: "Pays",
    contracts: "Contracts",
    demo: "Demo",
    gated: "Interest only",
    soldBy: "Sold by",
    gift: "Send as a gift",
    giftTo: "Recipient name or email",
    giftHint: "Gift vouchers can be bought for someone else. No live delivery in this release.",
    forSelf: "For myself",
  },
  de: {
    eyebrow: "AURIX Marktplatz",
    title: "Gutscheine, physisches Gold, Schmuck — von unabhängigen Händlern.",
    description:
      "Ein Multivendor-Katalog. Jedes Angebot nennt den Verkäufer. AURIX nimmt in diesem Stand keine Zahlung entgegen, hält kein Metall und liefert keine Bestellungen. Demo-Warenkörbe bleiben in diesem Browser.",
    vendors: "Händler",
    catalog: "Katalog",
    cart: "Demo-Warenkorb",
    add: "In den Warenkorb",
    buy: "Gutschein kaufen",
    interest: "Interesse vormerken",
    empty: "Warenkorb ist leer.",
    checkout: "Demo-Bestellung prüfen",
    split: "Bestellungen werden nach Händler getrennt. Es wird keine Live-Zahlung angenommen.",
    contact: "Schreiben Sie an tina.r@example.net. Formulare bleiben aus, bis eine dauerhafte Zustellung freigegeben ist.",
    pays: "Zahlt",
    contracts: "Vertragspartner",
    demo: "Demo",
    gated: "Nur Interesse",
    soldBy: "Verkauf durch",
    gift: "Als Geschenk senden",
    giftTo: "Name oder E-Mail der beschenkten Person",
    giftHint: "Gutscheine können für andere gekauft werden. In diesem Stand keine Live-Zustellung.",
    forSelf: "Für mich",
  },
  ar: {
    eyebrow: "سوق AURIX",
    title: "قسائم وذهب مادي ومجوهرات — من بائعين مستقلين.",
    description:
      "كتالوج متعدد البائعين. كل عرض يذكر البائع. AURIX لا يستلم دفعاً ولا يحفظ معدناً ولا ينفّذ طلبات في هذا الإصدار. سلة العرض تبقى في هذا المتصفح.",
    vendors: "البائعون",
    catalog: "الكتالوج",
    cart: "سلة تجريبية",
    add: "أضف إلى السلة",
    buy: "اشترِ القسيمة",
    interest: "سجّل الاهتمام",
    empty: "السلة فارغة.",
    checkout: "راجع الطلب التجريبي",
    split: "تُقسَّم الطلبات حسب البائع. لا يُقبل دفع حي.",
    contact: "راسل tina.r@example.net لتسجيل الاهتمام. النماذج متوقفة حتى اعتماد تسليم دائم.",
    pays: "يدفع",
    contracts: "طرف العقد",
    demo: "تجريبي",
    gated: "اهتمام فقط",
    soldBy: "البائع",
    gift: "أرسل كهدية",
    giftTo: "اسم المستلم أو بريده",
    giftHint: "يمكن شراء القسائم لشخص آخر. لا تسليم حي في هذا الإصدار.",
    forSelf: "لنفسي",
  },
} as const;

export function MarketplaceApp({ vendorSlug }: { vendorSlug?: string }) {
  const { locale } = useLanguage();
  const lang = locale === "de" || locale === "ar" ? locale : "en";
  const c = COPY[lang];
  const vendor = vendorSlug
    ? MARKETPLACE_VENDORS.find((v) => v.slug === vendorSlug)
    : undefined;
  const [category, setCategory] = useState<MarketplaceCategory | "all">("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [giftMode, setGiftMode] = useState(false);
  const [giftTo, setGiftTo] = useState("");

  const items = useMemo(() => {
    const base = vendor
      ? MARKETPLACE_ITEMS.filter((item) => item.vendorId === vendor.id)
      : itemsByCategory(category);
    return base;
  }, [category, vendor]);

  const totals = cartTotals(cart);

  function add(itemId: string) {
    setReviewed(false);
    const item = MARKETPLACE_ITEMS.find((i) => i.id === itemId);
    const gift =
      giftMode && item && (item.category === "voucher" || item.category === "payback")
        ? giftTo.trim()
        : "";
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === itemId && (l.giftTo ?? "") === gift);
      if (existing) {
        return prev.map((l) =>
          l.itemId === itemId && (l.giftTo ?? "") === gift ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [...prev, { itemId, qty: 1, giftTo: gift || undefined }];
    });
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 80% 0%, var(--glow-gold), transparent 55%), linear-gradient(165deg, #070a16 0%, #12162c 55%, #1a1830 100%)",
          }}
          aria-hidden
        />
        <Container className="relative py-16 sm:py-24">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.2em] text-gold-light">
              {c.eyebrow}
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">
              {vendor ? vendor.name : c.title}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
              {vendor ? vendor.blurb[lang] : c.description}
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-10">
        <Container>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">{c.vendors}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/marketplace/"
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                !vendor ? "bg-navy text-white" : "border border-[var(--color-line)] text-heading"
              }`}
            >
              {c.catalog}
            </Link>
            {MARKETPLACE_VENDORS.map((v) => (
              <Link
                key={v.id}
                href={`/marketplace/vendor/${v.slug}/`}
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  vendor?.id === v.id ? "bg-navy text-white" : "border border-[var(--color-line)] text-heading"
                }`}
              >
                {v.name}
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] py-12 sm:py-16">
        <Container>
          {!vendor ? (
            <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label={c.catalog}>
              {MARKETPLACE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold ${
                    category === cat.id ? "bg-navy text-white" : "border border-[var(--color-line)]"
                  }`}
                >
                  {cat.label[lang]}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mb-8 max-w-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGiftMode(false)}
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  !giftMode ? "bg-navy text-white" : "border border-[var(--color-line)]"
                }`}
              >
                {c.forSelf}
              </button>
              <button
                type="button"
                onClick={() => setGiftMode(true)}
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  giftMode ? "bg-navy text-white" : "border border-[var(--color-line)]"
                }`}
              >
                {c.gift}
              </button>
            </div>
            {giftMode ? (
              <label className="mt-4 block text-sm font-medium text-heading">
                {c.giftTo}
                <input
                  value={giftTo}
                  onChange={(e) => setGiftTo(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--color-line)] px-4 py-2.5 text-sm"
                />
                <span className="mt-2 block text-xs text-muted">{c.giftHint}</span>
              </label>
            ) : null}
          </div>

          <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
            <ul className="grid gap-6 sm:grid-cols-2">
              {items.map((item) => {
                const seller = vendorById(item.vendorId);
                return (
                  <li key={item.id} className="border-t-2 border-gold/50 pt-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-dark">
                      {MARKETPLACE_CATEGORIES.find((x) => x.id === item.category)?.label[lang]}
                    </p>
                    <h2 className="mt-2 font-display text-xl text-heading">{item.name[lang]}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{item.summary[lang]}</p>
                    <p className="mt-3 text-sm font-bold text-heading">
                      {formatEurCents(item.priceEurCents, lang)}{" "}
                      <span className="font-medium text-muted">{item.unitLabel[lang]}</span>
                    </p>
                    {seller ? (
                      <p className="mt-2 text-sm text-muted">
                        {c.soldBy}{" "}
                        <Link href={`/marketplace/vendor/${seller.slug}/`} className="font-semibold text-heading underline">
                          {seller.name}
                        </Link>
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs text-muted">
                      {c.pays}: {item.whoPays[lang]} · {c.contracts}: {item.whoContracts[lang]}
                    </p>
                    <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted">
                      {item.availability === "demo" ? c.demo : c.gated}
                    </p>
                    <button
                      type="button"
                      onClick={() => add(item.id)}
                      className="mt-4 rounded-full bg-navy px-5 py-2.5 text-sm font-bold text-white"
                    >
                      {item.category === "voucher" || item.category === "payback" ? c.buy : c.add}
                    </button>
                  </li>
                );
              })}
            </ul>

            <aside className="h-fit border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
              <h2 className="font-display text-lg text-heading">{c.cart}</h2>
              {totals.itemCount === 0 ? (
                <p className="mt-3 text-sm text-muted">{c.empty}</p>
              ) : (
                <ul className="mt-4 space-y-3 text-sm">
                  {cart.map((line) => {
                    const item = MARKETPLACE_ITEMS.find((i) => i.id === line.itemId);
                    if (!item) return null;
                    return (
                      <li key={`${line.itemId}-${line.giftTo ?? "self"}`} className="flex justify-between gap-3">
                        <span>
                          {item.name[lang]} × {line.qty}
                          {line.giftTo ? ` · ${c.gift}: ${line.giftTo}` : ""}
                        </span>
                        <span className="font-semibold">
                          {formatEurCents(item.priceEurCents * line.qty, lang)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-sm font-bold text-heading">
                {formatEurCents(totals.totalCents, lang)}
              </p>
              <button
                type="button"
                disabled={totals.itemCount === 0}
                onClick={() => setReviewed(true)}
                className="mt-4 w-full rounded-full bg-gradient-gold px-5 py-2.5 text-sm font-bold text-navy disabled:opacity-50"
              >
                {c.checkout}
              </button>
              {reviewed ? (
                <div className="mt-4 space-y-3 text-sm text-muted">
                  <p>{c.split}</p>
                  {totals.byVendor.map((group) => (
                    <p key={group.vendorId}>
                      {vendorById(group.vendorId)?.name}: {formatEurCents(group.subtotalCents, lang)}
                    </p>
                  ))}
                  <p>{c.contact}</p>
                </div>
              ) : null}
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
