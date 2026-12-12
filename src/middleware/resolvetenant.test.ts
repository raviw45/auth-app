import request from "supertest";
import { describe, it, expect } from "vitest";
import { buildApp } from "../app";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { createOrg } from "../modules/org/org.store";

// Uses the dev-only /debug/tenant route, which echoes req.tenant.
// setup.ts empties Postgres before each test.
const app = buildApp();
const tenantOf = (host: string) => request(app).get("/debug/tenant").set("Host", host);

describe("resolveTenant", () => {
  it("resolves a slug subdomain to its organization", async () => {
    const acme = await createOrg({ type: "AGENCY", name: "Acme", slug: "acme" });

    const res = await tenantOf(`acme.${env.APP_APEX}`).expect(200);

    expect(res.body.tenant).toMatchObject({ id: acme.id, slug: "acme", path: "/acme" });
  });

  it("resolves a verified custom domain to its organization", async () => {
    const acme = await createOrg({ type: "AGENCY", name: "Acme", slug: "acme" });
    await prisma.domain.create({ data: { orgId: acme.id, hostname: "agency.test", status: "VERIFIED" } });

    const res = await tenantOf("agency.test").expect(200);

    expect(res.body.tenant.id).toBe(acme.id);
  });

  it("does not resolve a custom domain that is still pending", async () => {
    const acme = await createOrg({ type: "AGENCY", name: "Acme", slug: "acme" });
    await prisma.domain.create({ data: { orgId: acme.id, hostname: "agency.test", status: "PENDING" } });

    await tenantOf("agency.test").expect(404);
  });

  it("sets no tenant on the auth host", async () => {
    const res = await tenantOf(env.AUTH_HOST).expect(200);

    expect(res.body.tenant).toBeNull();
  });

  it("returns 404 for a slug that matches no organization", async () => {
    await tenantOf(`ghost.${env.APP_APEX}`).expect(404);
  });

  it("returns 404 for an unrelated host, with no fallback tenant", async () => {
    await createOrg({ type: "AGENCY", name: "Acme", slug: "acme" });

    await tenantOf("evil.example").expect(404);
  });

  it("leaves /health reachable on a bare host with no tenant", async () => {
    await request(app).get("/health").set("Host", "unknown.example").expect(200);
  });
});
