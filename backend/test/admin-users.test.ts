import assert from "node:assert/strict";
import { once } from "node:events";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import express from "express";
import { pool } from "../src/db.ts";
import { errorHandler } from "../src/middleware/error.middleware.ts";
import { signAccessToken } from "../src/middleware/auth.middleware.ts";
import { resetRateLimits } from "../src/middleware/rate-limit.middleware.ts";
import { UserAdminModel } from "../src/models/user-admin.model.ts";
import { UserModel, type User } from "../src/models/user.model.ts";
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
const base = `http://127.0.0.1:${address.port}/api/admin`;

after(async () => {
  server.close();
  await pool.end();
});

const ADMIN_ID = 1;
const USER_ID = 2;
const users: Record<number, Partial<User>> = {
  [ADMIN_ID]: { id: ADMIN_ID, role: "admin", isActive: true, tokenVersion: 0 },
  [USER_ID]: { id: USER_ID, role: "user", isActive: true, tokenVersion: 0 },
};
const send = (path: string, id: number, init: RequestInit = {}) =>
  fetch(`${base}${path}`, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${signAccessToken(id)}` } });
const setRole = (target: string, actor: number, role: unknown) =>
  send(`/users/${target}/role`, actor, { method: "PATCH", body: JSON.stringify({ role }) });

const listed = { id: USER_ID, email: "driver@example.test", username: "Driver", role: "user", isActive: true, authProvider: "email", createdAt: "2026-12-01T00:00:00.000Z" };

beforeEach(() => {
  resetRateLimits();
  mock.method(UserModel, "findById", async (id: number) => (users[id] as User) ?? null);
});
afterEach(() => mock.restoreAll());

test("only admins can list users, change roles, or read the audit log", async () => {
  const search = mock.method(UserAdminModel, "search", async () => ({ items: [], total: 0 }));
  const change = mock.method(UserAdminModel, "changeRole", async () => ({ outcome: "changed" as const, user: listed }));
  assert.equal((await send("/users", USER_ID)).status, 403);
  assert.equal((await setRole(String(ADMIN_ID), USER_ID, "user")).status, 403);
  assert.equal((await send("/role-changes", USER_ID)).status, 403);
  assert.equal(search.mock.callCount(), 0);
  assert.equal(change.mock.callCount(), 0);
});

test("lists users with search and paging", async () => {
  const search = mock.method(UserAdminModel, "search", async () => ({ items: [listed], total: 1 }));
  const response = await send("/users?query=%20Driver%20&limit=10&offset=20", ADMIN_ID);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { items: [listed], total: 1 } });
  assert.deepEqual(search.mock.calls[0]?.arguments, [{ query: "Driver", limit: 10, offset: 20 }]);
});

test("rejects unknown roles and bad ids before touching the database", async () => {
  const change = mock.method(UserAdminModel, "changeRole", async () => ({ outcome: "changed" as const, user: listed }));
  assert.equal((await setRole(String(USER_ID), ADMIN_ID, "owner")).status, 400);
  assert.equal((await setRole("abc", ADMIN_ID, "admin")).status, 400);
  assert.equal(change.mock.callCount(), 0);
});

test("changes a role on behalf of the signed-in admin", async () => {
  const promoted = { ...listed, role: "admin" };
  const change = mock.method(UserAdminModel, "changeRole", async () => ({ outcome: "changed" as const, user: promoted }));
  const response = await setRole(String(USER_ID), ADMIN_ID, "admin");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: promoted });
  assert.deepEqual(change.mock.calls[0]?.arguments, [{ targetId: USER_ID, role: "admin", actorId: ADMIN_ID }]);
});

test("explains why a role change was refused", async () => {
  const cases = [
    { outcome: "missing", status: 404, message: "User not found" },
    { outcome: "inactive", status: 409, message: "This account is deactivated." },
    { outcome: "last-admin", status: 409, message: "At least one admin is required. Make someone else an admin first." },
  ] as const;
  for (const { outcome, status, message } of cases) {
    mock.method(UserAdminModel, "changeRole", async () => ({ outcome, user: null }));
    const response = await setRole(String(ADMIN_ID), ADMIN_ID, "user");
    assert.equal(response.status, status, outcome);
    assert.equal((await response.json()).message, message);
    mock.restoreAll();
    mock.method(UserModel, "findById", async (id: number) => (users[id] as User) ?? null);
  }
});

test("returns the role change audit log", async () => {
  const entry = { id: 3, userId: USER_ID, userEmail: "driver@example.test", changedById: ADMIN_ID, changedByEmail: "mod@example.test", oldRole: "user", newRole: "admin", createdAt: "2026-12-04T00:00:00.000Z" };
  mock.method(UserAdminModel, "recentRoleChanges", async () => [entry]);
  const response = await send("/role-changes", ADMIN_ID);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: [entry] });
});

test("role changes are rate limited per admin", async () => {
  mock.method(UserAdminModel, "changeRole", async () => ({ outcome: "unchanged" as const, user: listed }));
  for (let i = 0; i < 20; i++) assert.equal((await setRole(String(USER_ID), ADMIN_ID, "user")).status, 200);
  assert.equal((await setRole(String(USER_ID), ADMIN_ID, "user")).status, 429);
});
