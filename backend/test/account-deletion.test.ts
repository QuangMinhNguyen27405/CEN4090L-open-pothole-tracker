import assert from "node:assert/strict";
import { once } from "node:events";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import { pool } from "../src/db.ts";
import { signAccessToken } from "../src/middleware/auth.middleware.ts";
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
const base = `http://127.0.0.1:${address.port}/api/users/me`;

const ID = 9;
const PASSWORD = "current-pass";
let passwordHash = "";

const person = (overrides: Partial<UserWithPassword> = {}): UserWithPassword => ({
  id: ID, email: "person@example.test", username: "person", role: "user", avatarUrl: null, firebaseUid: null,
  isActive: true, tokenVersion: 0, createdAt: new Date(0), updatedAt: new Date(0), passwordHash, ...overrides,
});

before(async () => { passwordHash = await bcrypt.hash(PASSWORD, 4); });
beforeEach(() => resetRateLimits());
afterEach(() => mock.restoreAll());
after(async () => { server.close(); await pool.end(); });

const remove = (body: unknown) => fetch(base, {
  method: "DELETE",
  headers: { "content-type": "application/json", authorization: `Bearer ${signAccessToken(ID, 0)}` },
  body: JSON.stringify(body),
});

const stub = (account: UserWithPassword, result: "deleted" | "last-admin" = "deleted") => {
  mock.method(UserModel, "findById", async () => account as User);
  mock.method(UserModel, "findByIdWithPassword", async () => account);
  return mock.method(UserModel, "deleteAccount", async () => result);
};

test("deleting an email account needs the correct password", async () => {
  const deleteAccount = stub(person());
  assert.equal((await remove({})).status, 400);
  assert.equal((await remove({ password: "wrong-pass" })).status, 400);
  assert.equal(deleteAccount.mock.callCount(), 0);
});

test("deleting an account removes it and clears the session cookie", async () => {
  const deleteAccount = stub(person());
  const response = await remove({ password: PASSWORD });
  assert.equal(response.status, 200);
  assert.deepEqual(deleteAccount.mock.calls[0]!.arguments, [ID]);
  assert.match(response.headers.get("set-cookie") ?? "", /access_token=;/);
});

test("a Google account confirms deletion by typing its email", async () => {
  const deleteAccount = stub(person({ firebaseUid: "g-1", passwordHash: null }));
  assert.equal((await remove({ confirmEmail: "someone@else.test" })).status, 400);
  assert.equal((await remove({ confirmEmail: " Person@Example.test " })).status, 200);
  assert.equal(deleteAccount.mock.callCount(), 1);
});

test("the last admin cannot delete their account", async () => {
  stub(person({ role: "admin" }), "last-admin");
  const response = await remove({ password: PASSWORD });
  assert.equal(response.status, 409);
});

test("exporting data returns a downloadable JSON file", async () => {
  mock.method(UserModel, "findById", async () => person() as User);
  mock.method(UserModel, "exportData", async () => ({ profile: { email: "person@example.test" }, potholesReported: [], detections: [], confirmations: [] }));
  const response = await fetch(`${base}/export`, { headers: { authorization: `Bearer ${signAccessToken(ID, 0)}` } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-disposition") ?? "", /attachment; filename="openpotholemap-data\.json"/);
  const body = await response.json() as { profile: { email: string } };
  assert.equal(body.profile.email, "person@example.test");
});
