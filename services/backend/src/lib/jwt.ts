import jwt from "jsonwebtoken";

export function getJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const isProd = env.NODE_ENV === "production";
  const secret = env.JWT_SECRET;

  if (isProd) {
    if (!secret || secret === "dev-only-secret-change-in-prod" || secret === "aurix-dev-secret-do-not-use-in-production") {
      throw new Error("JWT_SECRET must be set to a secure secret in production");
    }
    return secret;
  }

  return secret ?? "aurix-dev-secret-do-not-use-in-production";
}

export interface AuthTokenPayload {
  sub: string; // user id
  email: string;
}

export function signToken(payload: AuthTokenPayload): string {
  const secret = getJwtSecret();
  return jwt.sign(payload, secret, { expiresIn: "12h" });
}

export function verifyToken(token: string): AuthTokenPayload {
  const secret = getJwtSecret();
  return jwt.verify(token, secret) as AuthTokenPayload;
}
