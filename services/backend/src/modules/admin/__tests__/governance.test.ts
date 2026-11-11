import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../../../app.js";

describe("Human-gated AI governance proposals (F-203)", () => {
  const app = createApp();

  it("creates proposals with requiresHumanApproval=true and status=open until an admin votes", async () => {
    const login = await request(app).post("/auth/login").send({
      email: "admin@aurix.com",
      password: "AurixAdmin!2026",
    });
    const token = login.body.token;

    // 1. Create a proposal
    const createRes = await request(app)
      .post("/admin/governance/proposals")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Update corridor fee for EG",
        description: "Adjust Egypt corridor fee from 1.9% to 1.7%",
        affectsReserves: false,
        affectsCompliance: true,
      });

    expect(createRes.status).toBe(201);
    const proposal = createRes.body.proposal;
    expect(proposal.requiresHumanApproval).toBe(true);
    expect(proposal.status).toBe("open");
    expect(proposal.id).toMatch(/^gov_/);

    // 2. Fetch list of proposals
    const listRes = await request(app)
      .get("/admin/governance/proposals")
      .set("Authorization", `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.proposals.some((p: any) => p.id === proposal.id)).toBe(true);

    // 3. Vote to approve
    const voteRes = await request(app)
      .post(`/admin/governance/proposals/${proposal.id}/vote`)
      .set("Authorization", `Bearer ${token}`)
      .send({ decision: "approved" });

    expect(voteRes.status).toBe(200);
    expect(voteRes.body.proposal.status).toBe("approved");

    // 4. Voting again on a closed proposal fails
    const reVote = await request(app)
      .post(`/admin/governance/proposals/${proposal.id}/vote`)
      .set("Authorization", `Bearer ${token}`)
      .send({ decision: "rejected" });

    expect(reVote.status).toBe(400);
  });

  it("exposes portfolio insights on GET /insights/portfolio", async () => {
    const userReg = await request(app).post("/auth/register").send({
      email: "insight_user@example.com",
      password: "Password123!",
      fullName: "Insight User",
    });
    const userToken = userReg.body.token;

    const res = await request(app)
      .get("/insights/portfolio")
      .set("Authorization", `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.summary).toBeDefined();
    expect(Array.isArray(res.body.suggestions)).toBe(true);
  });
});
