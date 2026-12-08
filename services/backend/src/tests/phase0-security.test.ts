import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { KycAdapter, resolveKycWebhookSecret } from "../adapters/kyc.adapter.js";
import { PspAdapter, resolvePspWebhookSecret } from "../adapters/psp.adapter.js";

describe("Phase 0 Security & Deployment Hardening", () => {
  const originalCors = process.env.CORS_ORIGINS;

  beforeEach(() => {
    process.env.CORS_ORIGINS = "https://app-staging.aurixapp.de,https://admin-staging.aurixapp.de";
  });

  afterEach(() => {
    if (originalCors === undefined) {
      delete process.env.CORS_ORIGINS;
    } else {
      process.env.CORS_ORIGINS = originalCors;
    }
  });

  it("allows configured CORS_ORIGINS with credentials and blocks unlisted origins", async () => {
    const app = createApp();

    const allowed = await request(app)
      .get("/health")
      .set("Origin", "https://app-staging.aurixapp.de");
    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://app-staging.aurixapp.de");
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");

    const blocked = await request(app)
      .get("/health")
      .set("Origin", "https://evil.example.com");
    expect(blocked.status).toBe(200);
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("sets helmet security headers on responses", async () => {
    const app = createApp();
    const res = await request(app).get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
  });

  it("fails closed when KYC or PSP webhook secrets are missing in production", () => {
    expect(() => resolveKycWebhookSecret({ NODE_ENV: "production" })).toThrow(/KYC_WEBHOOK_SECRET/);
    expect(() => resolvePspWebhookSecret({ NODE_ENV: "production" })).toThrow(/PSP_WEBHOOK_SECRET/);

    expect(
      resolveKycWebhookSecret({ NODE_ENV: "production", KYC_WEBHOOK_SECRET: "real-prod-secret" }),
    ).toBe("real-prod-secret");
    expect(
      resolvePspWebhookSecret({ NODE_ENV: "production", PSP_WEBHOOK_SECRET: "real-prod-secret" }),
    ).toBe("real-prod-secret");

    expect(() => new KycAdapter({ NODE_ENV: "production" })).toThrow(/KYC_WEBHOOK_SECRET/);
    expect(() => new PspAdapter({ NODE_ENV: "production" })).toThrow(/PSP_WEBHOOK_SECRET/);
  });

  it("rejects stale PSP webhook timestamps (> 300s) to prevent replay attacks", () => {
    const adapter = new PspAdapter({ NODE_ENV: "test", PSP_WEBHOOK_SECRET: "test-secret" });
    const payload = JSON.stringify({ id: "evt_1", type: "payment_intent.succeeded" });

    const validHeader = adapter.signPayload(payload);
    expect(adapter.verifyWebhookSignature(payload, validHeader)).toBe(true);

    const sigOnly = validHeader.split("v1=")[1];
    const staleTimestamp = Math.floor(Date.now() / 1000) - 600;
    expect(adapter.verifyWebhookSignature(payload, `t=${staleTimestamp},v1=${sigOnly}`)).toBe(false);
  });
});
