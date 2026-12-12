import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { hashPassword, verifyPassword } from "../src/auth/passwords.ts";
import type { AppConfig } from "../src/config.ts";
import { createMemoryAuthRepository } from "../src/auth/memory-repository.ts";

const ORIGIN = "http://localhost:3000";
const config: AppConfig = {
  nodeEnv: "test",
  port: 0,
  databaseUrl: "unused",
  allowedOrigins: [ORIGIN],
  sessionTtlMs: 60_000,
  cookieSecure: false,
  trustProxy: "loopback",
  rateLimit: false,
  memorySnapshotFile: null,
  answerProvider: "gemini",
  answerModel: "unused",
  geminiApiKey: undefined,
  uploadMaxBytes: 1024,
  retrievalMinSimilarity: 0.6,
};

// Synthetic test identity only.
const alice = { name: "Test User", email: "Test.User@example.com", password: "correct-horse-battery" };

function setup(overrides: Partial<AppConfig> = {}) {
  const store = createMemoryAuthRepository();
  const app = createApp({ config: { ...config, ...overrides }, authRepo: store.repo });
  return { ...store, agent: request.agent(app), app };
}

const sidCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers["set-cookie"] ?? []).find((c) => /^(__Host-)?sid=/.test(c));

describe("passwords", () => {
  it("hashes with argon2id and verifies", async () => {
    const hash = await hashPassword("a long password");
    assert.match(hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    assert.equal(await verifyPassword(hash, "a long password"), true);
    assert.equal(await verifyPassword(hash, "wrong password!"), false);
    assert.equal(await verifyPassword("garbage", "a long password"), false);
  });
});

describe("auth API", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it("signup creates the user, sets an httpOnly session cookie, and /me returns them", async () => {
    const res = await ctx.agent.post("/api/auth/signup").set("Origin", ORIGIN).send(alice);
    assert.equal(res.status, 201);
    assert.deepEqual(Object.keys(res.body).sort(), ["email", "id", "name"]);
    assert.equal(res.body.email, "test.user@example.com", "email is normalized");

    const cookie = sidCookie(res);
    assert.ok(cookie);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Path=\//);

    const me = await ctx.agent.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.id, res.body.id);
    assert.equal(me.headers["cache-control"], "no-store");
  });

  it("never stores the password or the raw session token", async () => {
    const res = await ctx.agent.post("/api/auth/signup").send(alice);
    const token = sidCookie(res)!.split(";")[0]!.split("=")[1]!;
    assert.notEqual(ctx.users[0]!.passwordHash, alice.password);
    assert.ok(!ctx.sessions.has(Buffer.from(token).toString("hex")));
    assert.equal(ctx.sessions.size, 1);
  });

  it("rejects signup with an invalid body and reports field errors", async () => {
    const res = await ctx.agent.post("/api/auth/signup").send({ name: "", email: "nope", password: "short" });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "validation_error");
    assert.ok(res.body.error.fields.email);
    assert.ok(res.body.error.fields.password);
  });

  it("rejects a duplicate email regardless of case", async () => {
    await ctx.agent.post("/api/auth/signup").send(alice);
    const res = await request(ctx.app)
      .post("/api/auth/signup")
      .send({ ...alice, email: alice.email.toUpperCase() });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "email_taken");
  });

  it("login succeeds with correct credentials", async () => {
    await request(ctx.app).post("/api/auth/signup").send(alice);
    const res = await ctx.agent.post("/api/auth/login").send({ email: alice.email, password: alice.password });
    assert.equal(res.status, 200);
    assert.ok(sidCookie(res));
    assert.equal((await ctx.agent.get("/api/auth/me")).status, 200);
  });

  it("login gives the same vague error for a wrong password and an unknown email", async () => {
    await request(ctx.app).post("/api/auth/signup").send(alice);
    const wrong = await request(ctx.app).post("/api/auth/login").send({ email: alice.email, password: "not-the-password" });
    const unknown = await request(ctx.app).post("/api/auth/login").send({ email: "nobody@example.com", password: "whatever-password" });
    for (const res of [wrong, unknown]) {
      assert.equal(res.status, 401);
      assert.deepEqual(res.body, {
        error: { code: "invalid_credentials", message: "Email or password is incorrect." },
      });
      assert.equal(sidCookie(res), undefined);
    }
  });

  it("logging in again replaces the previous session", async () => {
    await ctx.agent.post("/api/auth/signup").send(alice);
    await ctx.agent.post("/api/auth/login").send({ email: alice.email, password: alice.password });
    assert.equal(ctx.sessions.size, 1);
  });

  it("logout deletes the session server-side and clears the cookie", async () => {
    const signup = await ctx.agent.post("/api/auth/signup").send(alice);
    const stolen = sidCookie(signup)!.split(";")[0]!;

    const out = await ctx.agent.post("/api/auth/logout").set("Origin", ORIGIN);
    assert.equal(out.status, 204);
    assert.match(sidCookie(out)!, /Expires=Thu, 01 Jan 1970/);
    assert.equal(ctx.sessions.size, 0);

    // A copy of the old cookie no longer works.
    const me = await request(ctx.app).get("/api/auth/me").set("Cookie", stolen);
    assert.equal(me.status, 401);
    assert.equal(me.body.error.code, "unauthenticated");
  });

  it("/me without a session is 401", async () => {
    const res = await request(ctx.app).get("/api/auth/me");
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "unauthenticated");
  });

  it("expired sessions are rejected", async () => {
    const short = setup({ sessionTtlMs: 1 });
    await short.agent.post("/api/auth/signup").send(alice);
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await short.agent.get("/api/auth/me")).status, 401);
  });

  it("rejects state-changing requests from another origin", async () => {
    const res = await ctx.agent.post("/api/auth/signup").set("Origin", "https://evil.example").send(alice);
    assert.equal(res.status, 403);
    const res2 = await ctx.agent.post("/api/auth/logout").set("Sec-Fetch-Site", "cross-site");
    assert.equal(res2.status, 403);
    assert.equal(ctx.users.length, 0);
  });

  it("uses a __Host- prefixed Secure cookie when cookieSecure is on", async () => {
    const secure = setup({ cookieSecure: true });
    const res = await secure.agent.post("/api/auth/signup").send(alice);
    const cookie = sidCookie(res)!;
    assert.match(cookie, /^__Host-sid=/);
    assert.match(cookie, /Secure/);
  });

  it("handles malformed JSON and unknown routes without leaking details", async () => {
    const bad = await request(ctx.app).post("/api/auth/login").set("Content-Type", "application/json").send("{oops");
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.message, "The request could not be processed.");
    const missing = await request(ctx.app).get("/api/nope");
    assert.equal(missing.status, 404);
  });

  it("rate limits repeated login attempts", async () => {
    const limited = setup({ rateLimit: true });
    let last = 0;
    for (let i = 0; i < 11; i++) {
      last = (await limited.agent.post("/api/auth/login").send({ email: "x@example.com", password: "y" })).status;
    }
    assert.equal(last, 429);
  });
});
