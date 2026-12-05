import assert from "node:assert/strict";
import { once } from "node:events";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import express from "express";
import { pool } from "../src/db.ts";
import { signAccessToken } from "../src/middleware/auth.middleware.ts";
import { errorHandler } from "../src/middleware/error.middleware.ts";
import { NotificationModel } from "../src/models/notification.model.ts";
import { PotholeReviewModel } from "../src/models/pothole-review.model.ts";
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
const base = `http://127.0.0.1:${address.port}/api`;

const USER = 4;
const ADMIN = 1;
const account = (id: number): User => ({
  id, email: `u${id}@example.test`, username: `u${id}`, role: id === ADMIN ? "admin" : "user", avatarUrl: null,
  firebaseUid: null, isActive: true, tokenVersion: 0, createdAt: new Date(0), updatedAt: new Date(0),
});

beforeEach(() => { mock.method(UserModel, "findById", async (id: number) => account(id)); });
afterEach(() => mock.restoreAll());
after(async () => { server.close(); await pool.end(); });

const call = (method: string, path: string, caller: number | null = USER, body?: unknown) => fetch(`${base}${path}`, {
  method,
  headers: { "content-type": "application/json", ...(caller === null ? {} : { authorization: `Bearer ${signAccessToken(caller)}` }) },
  body: body === undefined ? undefined : JSON.stringify(body),
});

test("notification routes require sign-in", async () => {
  for (const [method, path] of [["GET", "/notifications"], ["POST", "/notifications/1/read"], ["POST", "/notifications/read-all"],
    ["GET", "/users/me/notification-preferences"], ["PUT", "/users/me/notification-preferences"]] as const) {
    assert.equal((await call(method, path, null, method === "PUT" ? { reportReviewed: true } : undefined)).status, 401, `${method} ${path}`);
  }
});

test("lists the caller's notifications with an unread count", async () => {
  const list = mock.method(NotificationModel, "list", async () => ({ items: [{ id: 3, type: "report_reviewed", message: "m", potholeId: 2, read: false, createdAt: "2026-01-01T00:00:00.000Z" }], unreadCount: 1 }));
  const response = await call("GET", "/notifications");
  assert.equal(response.status, 200);
  assert.deepEqual(list.mock.calls[0]!.arguments, [USER]);
  assert.equal((await response.json() as { data: { unreadCount: number } }).data.unreadCount, 1);
});

test("marking one notification read is scoped to the caller", async () => {
  const markRead = mock.method(NotificationModel, "markRead", async (_userId: number, id: number) => id === 3);
  assert.equal((await call("POST", "/notifications/3/read")).status, 200);
  assert.deepEqual(markRead.mock.calls[0]!.arguments, [USER, 3]);
  assert.equal((await call("POST", "/notifications/99/read")).status, 404);
});

test("marking all read uses the caller", async () => {
  const markAll = mock.method(NotificationModel, "markAllRead", async () => undefined);
  assert.equal((await call("POST", "/notifications/read-all")).status, 200);
  assert.deepEqual(markAll.mock.calls[0]!.arguments, [USER]);
});

test("preferences can be read and partly updated, with validation", async () => {
  mock.method(NotificationModel, "getPreferences", async () => ({ reportReviewed: true, reportConfirmed: true }));
  const set = mock.method(NotificationModel, "setPreferences", async (_id: number, prefs: object) => ({ reportReviewed: true, reportConfirmed: true, ...prefs }));
  const read = await call("GET", "/users/me/notification-preferences");
  assert.deepEqual((await read.json() as { data: object }).data, { reportReviewed: true, reportConfirmed: true });
  const updated = await call("PUT", "/users/me/notification-preferences", USER, { reportConfirmed: false });
  assert.equal(updated.status, 200);
  assert.deepEqual(set.mock.calls[0]!.arguments, [USER, { reportConfirmed: false }]);
  assert.equal((await call("PUT", "/users/me/notification-preferences", USER, { reportConfirmed: "no" })).status, 400);
  assert.equal((await call("PUT", "/users/me/notification-preferences", USER, {})).status, 400);
});

test("an admin decision notifies the reporter", async () => {
  mock.method(PotholeReviewModel, "recordDecision", async () => ({ _id: 5 }) as never);
  const notify = mock.method(NotificationModel, "notifyReporter", async () => undefined);
  assert.equal((await call("PATCH", "/admin/potholes/5/review", ADMIN, { decision: "rejected" })).status, 200);
  assert.deepEqual(notify.mock.calls[0]!.arguments, [{ potholeId: 5, actorId: ADMIN, type: "report_reviewed", message: "A moderator rejected your pothole report." }]);
});

test("a first confirmation notifies the reporter, a changed answer does not", async () => {
  const notify = mock.method(NotificationModel, "notifyReporter", async () => undefined);
  let inserted = true;
  mock.method(pool, "query", async (text: string) => {
    if (text.includes("INSERT INTO confirmations")) return { rows: [{ inserted }], rowCount: 1 };
    return { rows: [{ still_there: 1, not_there: 0 }], rowCount: 1 };
  });
  assert.equal((await call("POST", "/potholes/5/confirmations", USER, { stillThere: true })).status, 200);
  assert.deepEqual(notify.mock.calls[0]!.arguments, [{ potholeId: 5, actorId: USER, type: "report_confirmed", message: "Someone confirmed the pothole you reported is still there." }]);
  inserted = false;
  assert.equal((await call("POST", "/potholes/5/confirmations", USER, { stillThere: false })).status, 200);
  assert.equal(notify.mock.callCount(), 1);
});

test("a failed notification never breaks the action", async () => {
  mock.method(PotholeReviewModel, "recordDecision", async () => ({ _id: 5 }) as never);
  mock.method(NotificationModel, "notifyReporter", async () => { throw new Error("db down"); });
  mock.method(console, "error", () => undefined);
  assert.equal((await call("PATCH", "/admin/potholes/5/review", ADMIN, { decision: "verified" })).status, 200);
});
