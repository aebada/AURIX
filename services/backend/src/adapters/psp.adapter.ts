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
  type:
    | "payment_intent.succeeded"
    | "payment_intent.payment_failed"
    | "payout.paid"
    | "charge.refunded"
    | "charge.dispute.created";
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

const DEV_PSP_WEBHOOK_SECRET = "aurix_psp_webhook_secret_dev";
const WEBHOOK_TOLERANCE_SECONDS = 300;

export function resolvePspWebhookSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.PSP_WEBHOOK_SECRET;
  if (env.NODE_ENV === "production") {
    if (!secret || secret === DEV_PSP_WEBHOOK_SECRET) {
      throw new Error("PSP_WEBHOOK_SECRET must be set to a secure secret in production");
    }
    return secret;
  }
  return secret || DEV_PSP_WEBHOOK_SECRET;
}

export class PspAdapter {
  private readonly webhookSecret: string;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    this.webhookSecret = resolvePspWebhookSecret(env);
  }

  /**
   * Creates a deposit payment intent with Stripe (live REST when PSP_MODE=live) or sandbox stub.
   */
  async createDepositIntent(input: DepositIntentInput): Promise<DepositIntentResponse> {
    const provider = input.provider || "stripe";
    const isLive = (process.env.PSP_MODE || "sandbox").toLowerCase() === "live";

    if (isLive && provider === "stripe") {
      const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
      if (!secretKey) {
        throw new Error("STRIPE_NOT_CONFIGURED: STRIPE_SECRET_KEY is required when PSP_MODE=live");
      }
      const params = new URLSearchParams({
        amount: String(input.amountCents),
        currency: input.currency.toLowerCase(),
        "metadata[aurixUserId]": input.userId,
        "automatic_payment_methods[enabled]": "true",
      });
      const res = await fetch("https://api.stripe.com/v1/payment_intents", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`stripe_payment_intent_http_${res.status}`);
      }
      const data = (await res.json()) as {
        id: string;
        client_secret: string;
        amount: number;
        currency: string;
        status: string;
      };
      return {
        intentId: data.id,
        clientSecret: data.client_secret,
        provider: "stripe",
        amountCents: data.amount,
        currency: data.currency.toUpperCase(),
        status:
          data.status === "succeeded"
            ? "succeeded"
            : data.status === "processing"
              ? "processing"
              : "requires_payment_method",
      };
    }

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
   * Dispatches a SEPA/local bank payout via licensed partner Rails (live Stripe when PSP_MODE=live)
   */
  async createPayout(input: PayoutIntentInput): Promise<PayoutIntentResponse> {
    const isLive = (process.env.PSP_MODE || "sandbox").toLowerCase() === "live";

    if (isLive) {
      const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
      if (!secretKey) {
        throw new Error("STRIPE_NOT_CONFIGURED: STRIPE_SECRET_KEY is required when PSP_MODE=live");
      }
      const params = new URLSearchParams({
        amount: String(input.amountCents),
        currency: input.currency.toLowerCase(),
        "metadata[aurixUserId]": input.userId,
        "metadata[destinationIban]": input.destinationIban,
      });
      const res = await fetch("https://api.stripe.com/v1/payouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`stripe_payout_http_${res.status}`);
      }
      const data = (await res.json()) as { id: string; status: string };
      return {
        payoutId: data.id,
        amountCents: input.amountCents,
        currency: input.currency.toUpperCase(),
        destinationIban: input.destinationIban,
        status: data.status === "paid" ? "settled" : "pending",
      };
    }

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
      const tsMatch = signatureHeader.match(/t=(\d+)/);
      if (tsMatch) {
        const timestamp = Number(tsMatch[1]);
        const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
        if (!Number.isFinite(timestamp) || ageSeconds > WEBHOOK_TOLERANCE_SECONDS) {
          return false;
        }
      }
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
