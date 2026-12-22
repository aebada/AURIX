import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";

describe("Unified Inquiries & Auth Cookie Support (ADR-001, RISK-05)", () => {
  const app = createApp();

  it("persists contact, waitlist, and investor inquiries via POST /inquiries", async () => {
    const res = await request(app).post("/inquiries").send({
      type: "investor",
      name: "Dr. Investor",
      email: "investor@fund.com",
      organization: "Gold Ventures",
      ticketSize: "250k-1m",
      message: "Interested in seed round.",
    });

    expect(res.status).toBe(201);
    expect(res.body.inquiry).toBeDefined();
    expect(res.body.inquiry.id).toMatch(/^inq_/);
    expect(res.body.inquiry.email).toBe("investor@fund.com");
    expect(res.body.inquiry.status).toBe("new");
  }, 15_000);

  it("rejects invalid inquiry payloads with 400", async () => {
    const res = await request(app).post("/inquiries").send({
      type: "invalid_type",
      name: "",
      email: "not-an-email",
    });

    expect(res.status).toBe(400);
  });

  it("sets HttpOnly auth cookie on login/register and allows cookie-authenticated requests", async () => {
    const email = `cookie_${Date.now()}@example.com`;
    const regRes = await request(app).post("/auth/register").send({
      email,
      password: "Password123!",
      fullName: "Cookie User",
    });

    expect(regRes.status).toBe(201);
    const rawCookies = regRes.headers["set-cookie"];
    expect(rawCookies).toBeDefined();
    const cookies: string[] = Array.isArray(rawCookies) ? rawCookies : [String(rawCookies)];
    expect(cookies.some((c: string) => c.includes("aurix_access_token="))).toBe(true);
    expect(cookies.some((c: string) => c.includes("HttpOnly"))).toBe(true);

    // Extract cookie value
    const authCookie = cookies
      .find((c: string) => c.startsWith("aurix_access_token="))
      ?.split(";")[0];
    expect(authCookie).toBeDefined();

    // Authenticate GET /auth/me with Cookie instead of Authorization header
    const meRes = await request(app)
      .get("/auth/me")
      .set("Cookie", [authCookie!]);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(email);

    // Logout clears cookie
    const logoutRes = await request(app).post("/auth/logout");
    expect(logoutRes.status).toBe(200);
    const rawLogoutCookies = logoutRes.headers["set-cookie"];
    const logoutCookies: string[] = Array.isArray(rawLogoutCookies) ? rawLogoutCookies : [String(rawLogoutCookies)];
    expect(logoutCookies.some((c: string) => c.includes("aurix_access_token=;"))).toBe(true);
  });

  it("supports short-lived OAuth handoff code exchange", async () => {
    const email = `handoff_${Date.now()}@example.com`;
    const regRes = await request(app).post("/auth/register").send({
      email,
      password: "Password123!",
      fullName: "Handoff User",
    });
    const token = regRes.body.token;

    // Request handoff code
    const codeRes = await request(app)
      .post("/auth/handoff-code")
      .set("Authorization", `Bearer ${token}`);

    expect(codeRes.status).toBe(201);
    expect(codeRes.body.code).toBeDefined();
    expect(codeRes.body.code).toMatch(/^ho_/);

    const code = codeRes.body.code;

    // Exchange handoff code
    const exRes = await request(app)
      .post("/auth/exchange-code")
      .send({ code });

    expect(exRes.status).toBe(200);
    expect(exRes.body.token).toBe(token);
    expect(exRes.body.user.email).toBe(email);
    expect(exRes.headers["set-cookie"]).toBeDefined();

    // Replay attempt must fail
    const replayRes = await request(app)
      .post("/auth/exchange-code")
      .send({ code });

    expect(replayRes.status).toBe(400);
  });
});
