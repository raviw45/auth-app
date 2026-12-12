import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { registerUser } from "../modules/auth/auth.service";
import { assignMembership } from "../modules/org/membership.store";
import { createOrg } from "../modules/org/org.store";

// setup.ts empties Postgres and Redis before each test, including rate limit counters
const app = buildApp();

const AUTH = env.AUTH_HOST;
const ACME = `acme.${env.APP_APEX}`;
const NOVA = `nova.${env.APP_APEX}`;

const user = { email: "user@example.com", password: "correct-password-123", name: "Test User" };
const credentials = { email: user.email, password: user.password };

// verifyOrigin: the page making the request must be served from the host being called
const originOf = (host: string) => `http://${host}`;
const post = (path: string, host = AUTH) => request(app).post(path).set("Host", host).set("Origin", originOf(host));
const get = (path: string, host: string) => request(app).get(path).set("Host", host);

function setCookies(res: request.Response): string[] {
  return ((res.headers["set-cookie"] ?? []) as unknown as string[]).map((c) => c.split(";")[0] as string);
}

/** Returns the "refresh_token=..." pair from a response's Set-Cookie headers */
function refreshCookie(res: request.Response): string {
  const cookie = setCookies(res).find((c) => c.startsWith("refresh_token="));
  if (!cookie) throw new Error("Response did not set a refresh token cookie");
  return cookie;
}

const cookieHeader = (res: request.Response) => setCookies(res).join("; ");

/** Registers a user and gives them ADMIN over the whole Acme tree (Acme + Nova) */
async function seedTenants() {
  const acme = await createOrg({ type: "AGENCY", name: "Acme", slug: "acme" });
  await createOrg({ type: "SUBAGENCY", name: "Nova", slug: "nova", parentId: acme.id, isWhiteLabel: true });
  const registered = await registerUser(user.email, user.password, user.name);
  await assignMembership(registered.id, acme.id, "ADMIN", "SUBTREE");
  return registered;
}

/** login on the auth host -> follow the handoff URL on the tenant host */
async function signIn(callbackHost = ACME) {
  const login = await post("/auth/login").send(credentials).expect(200);
  const url = new URL(login.body.redirectTo);
  expect(url.hostname).toBe(ACME);
  return get(url.pathname + url.search, callbackHost);
}

describe("registration and login", () => {
  it("registers a user without starting a session", async () => {
    const res = await post("/auth/register").send(user).expect(201);
    expect(res.body).toMatchObject({ email: user.email });
    expect(setCookies(res)).toHaveLength(0);
  });

  it("rejects a duplicate email with 409", async () => {
    await post("/auth/register").send(user).expect(201);
    await post("/auth/register").send(user).expect(409);
  });

  it("gives the same 401 for a wrong password and an unknown user", async () => {
    await seedTenants();

    const wrongPassword = await post("/auth/login").send({ email: user.email, password: "wrong-password-123" }).expect(401);
    const unknownUser = await post("/auth/login").send({ email: "nobody@example.com", password: user.password }).expect(401);

    expect(wrongPassword.body).toEqual(unknownUser.body);
  });

  it("refuses login for a user who belongs to no organization", async () => {
    await registerUser(user.email, user.password, user.name);
    await post("/auth/login").send(credentials).expect(403);
  });

  it("refuses login on a tenant host", async () => {
    await seedTenants();
    await post("/auth/login", ACME).send(credentials).expect(404);
  });
});

describe("login handoff", () => {
  beforeEach(async () => {
    await seedTenants();
  });

  it("walks login -> callback -> /me on the right tenant", async () => {
    const callback = await signIn().then((res) => {
      expect(res.status).toBe(200);
      return res;
    });

    const me = await get("/auth/me", ACME).set("Cookie", cookieHeader(callback)).expect(200);
    expect(me.body).toMatchObject({ email: user.email, role: "USER", orgRole: "ADMIN" });
  });

  it("rejects a valid token used on a different tenant", async () => {
    const callback = await signIn();
    await get("/auth/me", NOVA).set("Cookie", cookieHeader(callback)).expect(401);
  });

  it("rejects /me without a cookie", async () => {
    await get("/auth/me", ACME).expect(401);
  });

  it("rejects a replayed handoff code", async () => {
    const login = await post("/auth/login").send(credentials).expect(200);
    const url = new URL(login.body.redirectTo);

    await get(url.pathname + url.search, ACME).expect(200);
    await get(url.pathname + url.search, ACME).expect(401);
  });

  it("rejects a code redeemed on a host it was not minted for", async () => {
    await signIn(NOVA).then((res) => expect(res.status).toBe(401));
  });

  it("rejects a callback on the auth host", async () => {
    await get("/auth/callback?code=" + "x".repeat(43), AUTH).expect(401);
  });
});

describe("refresh token reuse detection", () => {
  beforeEach(async () => {
    await seedTenants();
  });

  it("revokes the whole family when a used token is replayed", async () => {
    const original = refreshCookie(await signIn());

    const rotation = await post("/auth/refresh", ACME).set("Cookie", original).expect(200);
    const rotated = refreshCookie(rotation);
    expect(rotated).not.toBe(original);

    // The attack: the already-used token comes back
    await post("/auth/refresh", ACME).set("Cookie", original).expect(401);

    // The newest token must be dead too
    await post("/auth/refresh", ACME).set("Cookie", rotated).expect(401);
  });

  it("refuses to refresh once the membership has been removed", async () => {
    const original = refreshCookie(await signIn());

    await prisma.membership.deleteMany();

    await post("/auth/refresh", ACME).set("Cookie", original).expect(401);
  });

  it("refuses a refresh cookie presented to a different tenant", async () => {
    const original = refreshCookie(await signIn());
    await post("/auth/refresh", NOVA).set("Cookie", original).expect(401);
  });
});

describe("logout everywhere", () => {
  beforeEach(async () => {
    await seedTenants();
  });

  it("kills the access and refresh tokens of every session", async () => {
    // Two sessions, as if from two devices
    const laptop = await signIn();
    const phone = await signIn();
    await get("/auth/me", ACME).set("Cookie", cookieHeader(phone)).expect(200);

    await post("/auth/logout-all", ACME).set("Cookie", cookieHeader(laptop)).expect(204);

    // Access tokens: both are rejected, including the session that did not call logout-all
    await get("/auth/me", ACME).set("Cookie", cookieHeader(laptop)).expect(401);
    await get("/auth/me", ACME).set("Cookie", cookieHeader(phone)).expect(401);

    // Refresh tokens: neither can mint a new access token
    await post("/auth/refresh", ACME).set("Cookie", refreshCookie(laptop)).expect(401);
    await post("/auth/refresh", ACME).set("Cookie", refreshCookie(phone)).expect(401);
  });

  it("still allows logging in again afterwards", async () => {
    const before = await signIn();
    await post("/auth/logout-all", ACME).set("Cookie", cookieHeader(before)).expect(204);

    const after = await signIn();

    await get("/auth/me", ACME).set("Cookie", cookieHeader(after)).expect(200);
  });

  it("requires authentication", async () => {
    await post("/auth/logout-all", ACME).expect(401);
  });
});

describe("request protection", () => {
  it("rejects a login without an Origin header with 403", async () => {
    await request(app).post("/auth/login").set("Host", AUTH).send(credentials).expect(403);
  });

  it("rejects a login whose Origin is a different host with 403", async () => {
    await request(app)
      .post("/auth/login")
      .set("Host", AUTH)
      .set("Origin", "http://evil.example")
      .send(credentials)
      .expect(403);
  });

  it("returns 404 for an unknown tenant host", async () => {
    await get("/auth/me", `ghost.${env.APP_APEX}`).expect(404);
  });

  it("returns 429 once the login rate limit is exceeded", async () => {
    const attempt = () => post("/auth/login").send(credentials);

    // strictAuthLimiter allows 10 requests per window
    for (let i = 0; i < 10; i++) {
      await attempt().expect(401);
    }

    await attempt().expect(429);
  });
});
