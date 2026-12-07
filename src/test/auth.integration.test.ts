import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildApp } from "../app";
import { env } from "../config/env";

// setup.ts empties Postgres and Redis before each test, including rate limit counters
const app = buildApp();
const user = { email: "user@example.com", password: "correct-password-123", name: "Test User" };
const credentials = { email: user.email, password: user.password };

// verifyOrigin rejects state-changing requests that lack the client origin
const post = (path: string) => request(app).post(path).set("Origin", env.CLIENT_ORIGIN);

const register = () => post("/auth/register").send(user).expect(201);

/** Returns the "refresh_token=..." pair from a response's Set-Cookie headers */
function refreshCookie(res: request.Response): string {
  const cookies = (res.headers["set-cookie"] ?? []) as unknown as string[];
  const cookie = cookies.find((c) => c.startsWith("refresh_token="))?.split(";")[0];
  if (!cookie) throw new Error("Response did not set a refresh token cookie");
  return cookie;
}

describe("auth flow", () => {
  it("registers, logs in and returns the current user from /me", async () => {
    const agent = request.agent(app); // keeps cookies between requests

    const registered = await register();

    await agent.post("/auth/login").set("Origin", env.CLIENT_ORIGIN).send(credentials).expect(200);

    const me = await agent.get("/auth/me").expect(200);
    expect(me.body).toMatchObject({ sub: registered.body.id, email: user.email, role: "USER" });
  });

  it("rejects a duplicate email with 409", async () => {
    await register();

    await post("/auth/register").send(user).expect(409);
  });

  it("gives the same 401 for a wrong password and an unknown user", async () => {
    await register();

    const wrongPassword = await post("/auth/login")
      .send({ email: user.email, password: "wrong-password-123" })
      .expect(401);
    const unknownUser = await post("/auth/login")
      .send({ email: "nobody@example.com", password: user.password })
      .expect(401);

    expect(wrongPassword.body).toEqual(unknownUser.body);
  });

  it("rejects /me without a cookie", async () => {
    await request(app).get("/auth/me").expect(401);
  });
});

describe("refresh token reuse detection", () => {
  it("revokes the whole family when a used token is replayed", async () => {
    await register();
    const login = await post("/auth/login").send(credentials).expect(200);
    const original = refreshCookie(login);

    const rotation = await post("/auth/refresh").set("Cookie", original).expect(200);
    const rotated = refreshCookie(rotation);
    expect(rotated).not.toBe(original);

    // The attack: the already-used token comes back
    await post("/auth/refresh").set("Cookie", original).expect(401);

    // The newest token must be dead too
    await post("/auth/refresh").set("Cookie", rotated).expect(401);
  });
});

describe("request protection", () => {
  it("rejects a login without an Origin header with 403", async () => {
    await request(app).post("/auth/login").send(credentials).expect(403);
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
