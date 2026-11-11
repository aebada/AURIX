import crypto from "node:crypto";

export interface GiftCardCatalogItem {
  id: string;
  brand: string;
  country: string;
  currency: string;
  minAmount: number;
  maxAmount: number;
  goldEquivalentGramsEstimate: number;
}

export interface PurchaseGiftCardRequest {
  userId: string;
  cardId: string;
  amountFiat: number;
  paymentAsset: "FIAT" | "GOLD";
}

export interface GiftCardOrder {
  orderId: string;
  cardId: string;
  brand: string;
  claimCode: string;
  amountFiat: number;
  paymentAsset: "FIAT" | "GOLD";
  paidGrams?: number;
  status: "ISSUED" | "REDEEMED";
  createdAt: string;
}

export class VoucherAdapter {
  private catalog: GiftCardCatalogItem[] = [
    {
      id: "gc_amazon_de",
      brand: "Amazon Germany",
      country: "DE",
      currency: "EUR",
      minAmount: 10,
      maxAmount: 500,
      goldEquivalentGramsEstimate: 0.125, // ~10 EUR @ 80 EUR/g
    },
    {
      id: "gc_carrefour_ae",
      brand: "Carrefour UAE",
      country: "AE",
      currency: "AED",
      minAmount: 50,
      maxAmount: 1000,
      goldEquivalentGramsEstimate: 0.16,
    },
    {
      id: "gc_apple_eu",
      brand: "Apple Store Europe",
      country: "DE",
      currency: "EUR",
      minAmount: 25,
      maxAmount: 500,
      goldEquivalentGramsEstimate: 0.3125,
    },
  ];

  async getCatalog(): Promise<GiftCardCatalogItem[]> {
    return [...this.catalog];
  }

  async issueCard(req: PurchaseGiftCardRequest): Promise<GiftCardOrder> {
    const card = this.catalog.find((c) => c.id === req.cardId);
    if (!card) throw new Error("Gift card item not found in catalog");

    const claimCode = `AX-GIFT-${crypto.randomBytes(4).toString("hex").toUpperCase()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const orderId = `gco_${crypto.randomBytes(8).toString("hex")}`;

    return {
      orderId,
      cardId: req.cardId,
      brand: card.brand,
      claimCode,
      amountFiat: req.amountFiat,
      paymentAsset: req.paymentAsset,
      paidGrams: req.paymentAsset === "GOLD" ? Number((req.amountFiat / 80).toFixed(4)) : undefined,
      status: "ISSUED",
      createdAt: new Date().toISOString(),
    };
  }
}

export const voucherAdapter = new VoucherAdapter();
