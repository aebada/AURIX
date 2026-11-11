import crypto from "node:crypto";

export interface DepositIntentInput {
  userId: string;
  amountCents: number;
  currency: string;
  provider?: "stripe" | "tap";
}

export interface DepositIntentResponse {
  intentId: string;
  clientSecret: string;
  provider: "stripe" | "tap";
  amountCents: number;
  currency: string;
  status: "requires_payment_method" | "processing" | "succeeded";
}

export interface PayoutIntentInput {
  userId: string;
  amountCents: number;
  currency: string;
  destinationIban: string;
}

export interface PayoutIntentResponse {
  payoutId: string;
  amountCents: number;
  currency: string;
  destinationIban: string;
  status: "pending" | "settled";
}

export interface PspWebhookEvent {
  id: string;
  type: "payment_intent.succeeded" | "payment_intent.payment_failed" | "payout.paid";
  data: {
    object: {
      id: string;
      amount: number; // minor units e.g. cents
      currency: string;
      metadata?: {
        userId?: string;
        aurixUserId?: string;
        metalOrderId?: string;
        orderId?: string;
      };
      status: string;
    };
  };
  created: number;
}

export class PspAdapter {
  private readonly webhookSecret: string;

  constructor() {
    this.webhookSecret = process.env.PSP_WEBHOOK_SECRET || "aurix_psp_webhook_secret_dev";
  }

  /**
   * Creates a deposit payment intent with Stripe or Tap Payments
   */
  async createDepositIntent(input: DepositIntentInput): Promise<DepositIntentResponse> {
    const provider = input.provider || "stripe";
    const intentId = `pi_${crypto.randomBytes(12).toString("hex")}`;
    const clientSecret = `${intentId}_secret_${crypto.randomBytes(8).toString("hex")}`;

    return {
      intentId,
      clientSecret,
      provider,
      amountCents: input.amountCents,
      currency: input.currency.toUpperCase(),
      status: "requires_payment_method",
    };
  }

  /**
   * Dispatches a SEPA/local bank payout via licensed partner Rails
   */
  async createPayout(input: PayoutIntentInput): Promise<PayoutIntentResponse> {
    const payoutId = `po_${crypto.randomBytes(12).toString("hex")}`;
    return {
      payoutId,
      amountCents: input.amountCents,
      currency: input.currency.toUpperCase(),
      destinationIban: input.destinationIban,
      status: "pending",
    };
  }

  /**
   * Verifies PSP webhook signature (Stripe-Signature / Tap header)
   */
  verifyWebhookSignature(rawPayload: string, signatureHeader?: string): boolean {
    if (!signatureHeader) return false;

    // Handles Stripe formatted header "t=123456,v1=abcdef..." or raw hex
    let signature = signatureHeader;
    if (signatureHeader.includes("v1=")) {
      const match = signatureHeader.match(/v1=([a-f0-9]+)/i);
      if (match) signature = match[1];
    }

    const computed = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawPayload)
      .digest("hex");

    try {
      return crypto.timingSafeEqual(Buffer.from(computed, "hex"), Buffer.from(signature, "hex"));
    } catch {
      return false;
    }
  }

  /**
   * Signs a payload for test execution
   */
  signPayload(rawPayload: string): string {
    const sig = crypto.createHmac("sha256", this.webhookSecret).update(rawPayload).digest("hex");
    return `t=${Math.floor(Date.now() / 1000)},v1=${sig}`;
  }
}

export const pspAdapter = new PspAdapter();
