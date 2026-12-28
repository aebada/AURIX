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
   * When KYC_PROVIDER=sumsub, signs and calls Sumsub's live /resources/accessTokens API.
   * Fails closed if Sumsub credentials are missing.
   */
  async generateSdkToken(userId: string, levelName = "basic-kyc-level"): Promise<KycProviderVerificationSession> {
    const activeProvider = ((process.env.KYC_PROVIDER as any) || this.provider || "sandbox").toLowerCase();
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();

    if (activeProvider === "sumsub") {
      const appToken = process.env.SUMSUB_APP_TOKEN?.trim();
      const secretKey = process.env.SUMSUB_SECRET_KEY?.trim();
      if (!appToken || !secretKey) {
        throw new Error(
          "SUMSUB_NOT_CONFIGURED: set SUMSUB_APP_TOKEN and SUMSUB_SECRET_KEY when KYC_PROVIDER=sumsub",
        );
      }

      const path = `/resources/accessTokens?userId=${encodeURIComponent(userId)}&levelName=${encodeURIComponent(levelName)}&ttlInSecs=3600`;
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = crypto
        .createHmac("sha256", secretKey)
        .update(`${ts}POST${path}`)
        .digest("hex");

      const baseUrl = (process.env.SUMSUB_BASE_URL || "https://api.sumsub.com").replace(/\/$/, "");
      const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "X-App-Token": appToken,
          "X-App-Access-Ts": ts,
          "X-App-Access-Sig": sig,
        },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`sumsub_token_http_${res.status}`);
      }
      const data = (await res.json()) as { token?: string; userId?: string };
      if (!data.token) {
        throw new Error("sumsub_token_missing");
      }

      return {
        token: data.token,
        provider: "sumsub",
        applicantId: data.userId || userId,
        expiresAt,
      };
    }

    const applicantId = `app_${userId}_${Date.now().toString(36)}`;
    const token = `kyc_tok_${crypto.randomBytes(16).toString("hex")}`;

    return {
      token,
      provider: activeProvider as "sumsub" | "onfido" | "sandbox",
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
