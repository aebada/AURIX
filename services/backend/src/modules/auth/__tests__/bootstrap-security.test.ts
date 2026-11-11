import { describe, it, expect } from "vitest";
import { getJwtSecret } from "../../../lib/jwt.js";
import { shouldSeedBootstrapAdmin } from "../../../data/mock-db.js";

describe("Production secret & bootstrap admin guards (RISK-02)", () => {
  it("refuses default JWT secret in production", () => {
    expect(() =>
      getJwtSecret({
        NODE_ENV: "production",
        JWT_SECRET: "dev-only-secret-change-in-prod",
      } as NodeJS.ProcessEnv),
    ).toThrow(/JWT_SECRET must be set to a secure secret in production/i);

    expect(() =>
      getJwtSecret({
        NODE_ENV: "production",
      } as NodeJS.ProcessEnv),
    ).toThrow(/JWT_SECRET must be set to a secure secret in production/i);
  });

  it("accepts strong JWT secret in production", () => {
    const secret = getJwtSecret({
      NODE_ENV: "production",
      JWT_SECRET: "super-secure-production-secret-12345",
    } as NodeJS.ProcessEnv);
    expect(secret).toBe("super-secure-production-secret-12345");
  });

  it("does not seed hardcoded admin password in production when env vars are unset", () => {
    expect(shouldSeedBootstrapAdmin({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe(false);
  });

  it("seeds bootstrap admin in production only when BOOTSTRAP_ADMIN_PASSWORD is set", () => {
    expect(
      shouldSeedBootstrapAdmin({
        NODE_ENV: "production",
        BOOTSTRAP_ADMIN_PASSWORD: "ProdAdminSecurePassword2026!",
      } as NodeJS.ProcessEnv),
    ).toBe(true);
  });
});
