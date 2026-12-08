import crypto from "node:crypto";

export interface KycProviderVerificationSession {
  token: string;
  provider: "sumsub" | "onfido" | "sandbox";
  applicantId: string;
  expiresAt: string;
}

export interface KycWebhookPayload {
  applicantId: string;
  externalUserId: string; // userId in AURIX
  reviewStatus: "init" | "pending" | "completed";
  reviewResult: {
    reviewAnswer: "GREEN" | "RED";
    moderationComment?: string;
    clientComment?: string;
    rejectLabels?: string[];
  };
  createdAt: string;
}

const DEV_KYC_WEBHOOK_SECRET = "aurix_kyc_webhook_dev_secret";

export function resolveKycWebhookSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.KYC_WEBHOOK_SECRET;
  if (env.NODE_ENV === "production") {
    if (!secret || secret === DEV_KYC_WEBHOOK_SECRET) {
      throw new Error("KYC_WEBHOOK_SECRET must be set to a secure secret in production");
    }
    return secret;
  }
  return secret || DEV_KYC_WEBHOOK_SECRET;
}

export class KycAdapter {
  private readonly secretKey: string;
  private readonly provider: "sumsub" | "onfido" | "sandbox";
  private readonly seenWebhookDigests = new Set<string>();

  constructor(env: NodeJS.ProcessEnv = process.env) {
    this.secretKey = resolveKycWebhookSecret(env);
    this.provider = (env.KYC_PROVIDER as any) || "sandbox";
  }

  /**
   * Generates an SDK session token for the mobile or web client.
   * In sandbox mode, returns an instant verifiable session.
   */
  async generateSdkToken(userId: string, levelName = "basic-kyc-level"): Promise<KycProviderVerificationSession> {
    const applicantId = `app_${userId}_${Date.now().toString(36)}`;
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();

    // In a live integration, make HTTPS POST to SumSub / Onfido API:
    // https://api.sumsub.com/resources/accessTokens?userId=...
    const token = `kyc_tok_${crypto.randomBytes(16).toString("hex")}`;

    return {
      token,
      provider: this.provider,
      applicantId,
      expiresAt,
    };
  }

  /**
   * Validates HMAC-SHA256 signature of incoming webhooks to ensure authenticity.
   */
  verifyWebhookSignature(rawBody: string, signatureHeader?: string): boolean {
    if (!signatureHeader) return false;
    const computed = crypto
      .createHmac("sha256", this.secretKey)
      .update(rawBody)
      .digest("hex");
    
    // Constant time comparison to prevent timing attacks
    try {
      return crypto.timingSafeEqual(Buffer.from(computed, "hex"), Buffer.from(signatureHeader, "hex"));
    } catch {
      return false;
    }
  }

  /**
   * Sign a payload (used in tests and internal mock dispatch).
   */
  signPayload(payload: string): string {
    return crypto.createHmac("sha256", this.secretKey).update(payload).digest("hex");
  }
}

export const kycAdapter = new KycAdapter();
