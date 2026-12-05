import assert from "node:assert/strict";
import { once } from "node:events";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import { app as realApp } from "../src/app.ts";
import { pool } from "../src/db.ts";
import { assertJwtSecret, signAccessToken } from "../src/middleware/auth.middleware.ts";
import { errorHandler } from "../src/middleware/error.middleware.ts";
import { resetRateLimits } from "../src/middleware/rate-limit.middleware.ts";
import { UserModel, type User, type UserWithPassword } from "../src/models/user.model.ts";
import { router } from "../src/routes/index.ts";

process.env.JWT_SECRET = "test-secret";

const app = express();
app.use(express.json());
app.use("/api", router);
app.use(errorHandler);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
if (!address || typeof address === "string") throw new Error("Expected a TCP address");
const base = `http://127.0.0.1:${address.port}/api`;

const ID = 7;
const PASSWORD = "current-pass";
let passwordHash = "";

const person = (overrides: Partial<UserWithPassword> = {}): UserWithPassword => ({
  id: ID,
  email: "person@example.test",
  username: "person",
  role: "user",
  avatarUrl: null,
  firebaseUid: null,
  isActive: true,
  tokenVersion: 0,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  passwordHash,
  ...overrides,
});

before(async () => { passwordHash = await bcrypt.hash(PASSWORD, 4); });
beforeEach(() => resetRateLimits());
afterEach(() => mock.restoreAll());
after(async () => { server.close(); await pool.end(); });

const send = (method: string, path: string, body?: unknown, token = signAccessToken(ID, 0)) =>
  fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("a token issued before the session version changed is rejected", async () => {
  mock.method(UserModel, "findById", async () => person({ tokenVersion: 1 }) as User);
  assert.equal((await send("GET", "/auth/me", undefined, signAccessToken(ID, 0))).status, 401);
  assert.equal((await send("GET", "/auth/me", undefined, signAccessToken(ID, 1))).status, 200);
});

test("changing the password revokes other sessions and keeps this one signed in", async () => {
  mock.method(UserModel, "findById", async () => person() as User);
  mock.method(UserModel, "findByIdWithPassword", async () => person());
  const setPassword = mock.method(UserModel, "setPassword", async () => 1);
  const response = await send("PUT", "/users/me/password", { currentPassword: PASSWORD, newPassword: "a-better-pass" });
  assert.equal(response.status, 200);
  assert.equal(setPassword.mock.callCount(), 1);
  const cookie = response.headers.get("set-cookie") ?? "";
  assert.match(cookie, /access_token=/);
  assert.match(cookie, /HttpOnly/i);
});

test("a new password must be 8 characters and fit bcrypt's 72-byte limit", async () => {
  mock.method(UserModel, "findById", async () => person() as User);
  mock.method(UserModel, "findByIdWithPassword", async () => person());
  mock.method(UserModel, "setPassword", async () => 1);
  assert.equal((await send("PUT", "/users/me/password", { currentPassword: PASSWORD, newPassword: "short7!" })).status, 400);
  assert.equal((await send("PUT", "/users/me/password", { currentPassword: PASSWORD, newPassword: "é".repeat(37) })).status, 400);
});

test("changing the email requires the current password", async () => {
  mock.method(UserModel, "findById", async () => person() as User);
  mock.method(UserModel, "findByIdWithPassword", async () => person());
  mock.method(UserModel, "findByEmail", async () => null);
  const update = mock.method(UserModel, "update", async () => person({ email: "new@example.test" }) as User);
  assert.equal((await send("PUT", "/users/me", { email: "new@example.test" })).status, 400);
  assert.equal((await send("PUT", "/users/me", { email: "new@example.test", currentPassword: "wrong-pass" })).status, 400);
  assert.equal((await send("PUT", "/users/me", { email: "new@example.test", currentPassword: PASSWORD })).status, 200);
  assert.equal(update.mock.callCount(), 1);
});

test("a Google account cannot change its email", async () => {
  mock.method(UserModel, "findById", async () => person({ firebaseUid: "g-1", passwordHash: null }) as User);
  mock.method(UserModel, "findByIdWithPassword", async () => person({ firebaseUid: "g-1", passwordHash: null }));
  const update = mock.method(UserModel, "update", async () => person() as User);
  const response = await send("PUT", "/users/me", { email: "new@example.test", currentPassword: "anything" });
  assert.equal(response.status, 400);
  assert.equal(update.mock.callCount(), 0);
});

test("an avatar URL must use https", async () => {
  mock.method(UserModel, "findById", async () => person() as User);
  assert.equal((await send("PUT", "/users/me", { avatarUrl: "javascript:alert(1)" })).status, 400);
  assert.equal((await send("PUT", "/users/me", { avatarUrl: "http://example.test/a.png" })).status, 400);
});

test("signup stores the email in lowercase and needs an 8-character password", async () => {
  mock.method(UserModel, "findByEmail", async () => null);
  const create = mock.method(UserModel, "create", async (data: { email: string }) => person({ email: data.email }) as User);
  const weak = await fetch(`${base}/auth/signup`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "New@Example.test", username: "newbie", password: "short7!", acceptedTerms: true }) });
  assert.equal(weak.status, 400);
  const ok = await fetch(`${base}/auth/signup`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "New@Example.test", username: "newbie", password: "long-enough", acceptedTerms: true }) });
  assert.equal(ok.status, 201);
  assert.equal(create.mock.calls[0]!.arguments[0].email, "new@example.test");
});

test("repeated login attempts are rate limited", async () => {
  mock.method(UserModel, "findByEmail", async () => null);
  const attempt = () => fetch(`${base}/auth/login`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "person@example.test", password: "guess" }) });
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
  const blocked = await attempt();
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});

test("the app sends security headers and hides its framework", async () => {
  const realServer = realApp.listen(0, "127.0.0.1");
  await once(realServer, "listening");
  const port = (realServer.address() as { port: number }).port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.match(response.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    assert.equal(response.headers.get("x-powered-by"), null);
  } finally {
    realServer.close();
  }
});

test("unexpected errors return JSON without internals", async () => {
  mock.method(UserModel, "findById", async () => { throw new Error("db password is hunter2"); });
  const response = await send("GET", "/users/me");
  assert.equal(response.status, 500);
  const text = await response.text();
  assert.doesNotMatch(text, /hunter2|at .*\.ts/);
  assert.deepEqual(JSON.parse(text), { message: "Something went wrong. Please try again." });
});

test("production refuses a short JWT secret", () => {
  assert.throws(() => assertJwtSecret("short", "production"), /JWT_SECRET/);
  assert.doesNotThrow(() => assertJwtSecret("x".repeat(32), "production"));
  assert.doesNotThrow(() => assertJwtSecret("short", "development"));
});
