import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import path from "node:path";
import { test } from "node:test";
import pg, { type Pool } from "pg";

// Set POSTGIS_TEST_ADMIN_URL to a PostgreSQL connection that can CREATE DATABASE.
// This suite creates a uniquely named database, loads schema.sql, and drops it afterward.
test("notifications against an isolated database", async (t) => {
  const adminUrl = process.env.POSTGIS_TEST_ADMIN_URL;
  assert.ok(adminUrl, "Set POSTGIS_TEST_ADMIN_URL to run PostGIS integration tests");
  const dbName = `notify_it_${randomBytes(6).toString("hex")}`;
  const testUrl = new URL(adminUrl);
  testUrl.pathname = `/${dbName}`;

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  let created = false;
  let pool: Pool | undefined;
  let server: Server | undefined;
  t.after(async () => {
    if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    if (pool) await pool.end();
    if (created) await admin.query(`DROP DATABASE "${dbName}" WITH (FORCE)`);
    await admin.end();
  });

  await admin.query(`CREATE DATABASE "${dbName}"`);
  created = true;
  const setup = new pg.Client({ connectionString: testUrl.toString() });
  try {
    await setup.connect();
    await setup.query(await readFile(path.join(import.meta.dirname, "..", "db", "schema.sql"), "utf8"));
  } finally {
    await setup.end();
  }

  process.env.DATABASE_URL = testUrl.toString();
  process.env.JWT_SECRET = "notifications-integration-test-secret";
  const { app } = await import("../src/app.ts");
  const { pool: appPool } = await import("../src/db.ts");
  const { signAccessToken } = await import("../src/middleware/auth.middleware.ts");
  pool = appPool;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;

  const users = await pool.query<{ id: number }>(
    `INSERT INTO users (email, username, role) VALUES
       ('reporter@example.test', 'Reporter', 'user'), ('driver@example.test', 'Driver', 'user'), ('mod@example.test', 'Mod', 'admin')
     RETURNING id`,
  );
  const [reporter, driver, moderator] = users.rows.map((row) => row.id) as [number, number, number];
  const pothole = await pool.query<{ id: number }>(
    `INSERT INTO potholes (location, confidence, reported_by)
     VALUES (ST_SetSRID(ST_MakePoint(-84.28, 30.44), 4326)::geography, 0.9, $1) RETURNING id`,
    [reporter],
  );
  const potholeId = pothole.rows[0]!.id;

  const as = (id: number) => ({ Authorization: `Bearer ${signAccessToken(id)}`, "Content-Type": "application/json" });
  const send = async (id: number, method: string, route: string, body?: unknown, status = 200) => {
    const response = await fetch(base + route, { method, headers: as(id), body: body === undefined ? undefined : JSON.stringify(body) });
    const json: any = await response.json();
    assert.equal(response.status, status, `${method} ${route}: ${JSON.stringify(json)}`);
    return json;
  };
  const inbox = async (id: number) => (await send(id, "GET", "/notifications")).data as {
    items: Array<{ id: number; type: string; read: boolean; potholeId: number }>; unreadCount: number;
  };

  await send(driver, "POST", `/potholes/${potholeId}/confirmations`, { stillThere: true });
  await send(driver, "POST", `/potholes/${potholeId}/confirmations`, { stillThere: false });
  await send(reporter, "POST", `/potholes/${potholeId}/confirmations`, { stillThere: true });
  let mine = await inbox(reporter);
  assert.deepEqual(mine.items.map((n) => [n.type, n.potholeId]), [["report_confirmed", potholeId]]);
  assert.equal(mine.unreadCount, 1);
  assert.equal((await inbox(driver)).items.length, 0);

  await send(reporter, "PUT", "/users/me/notification-preferences", { reportReviewed: false });
  await send(moderator, "PATCH", `/admin/potholes/${potholeId}/review`, { decision: "verified" });
  assert.equal((await inbox(reporter)).items.length, 1);

  await send(reporter, "PUT", "/users/me/notification-preferences", { reportReviewed: true });
  await send(moderator, "PATCH", `/admin/potholes/${potholeId}/review`, { decision: "rejected" });
  mine = await inbox(reporter);
  assert.deepEqual(mine.items.map((n) => n.type), ["report_reviewed", "report_confirmed"]);
  assert.equal(mine.unreadCount, 2);

  await send(driver, "POST", `/notifications/${mine.items[0]!.id}/read`, undefined, 404);
  await send(reporter, "POST", `/notifications/${mine.items[0]!.id}/read`);
  assert.equal((await inbox(reporter)).unreadCount, 1);
  await send(reporter, "POST", "/notifications/read-all");
  assert.equal((await inbox(reporter)).unreadCount, 0);

  const prefs = await send(reporter, "GET", "/users/me/notification-preferences");
  assert.deepEqual(prefs.data, { reportReviewed: true, reportConfirmed: true });
});
