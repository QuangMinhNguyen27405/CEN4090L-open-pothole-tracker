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
test("admin role management against an isolated database", async (t) => {
  const adminUrl = process.env.POSTGIS_TEST_ADMIN_URL;
  assert.ok(adminUrl, "Set POSTGIS_TEST_ADMIN_URL to run PostGIS integration tests");
  const dbName = `roles_it_${randomBytes(6).toString("hex")}`;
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
  process.env.JWT_SECRET = "roles-integration-test-secret";
  const { app } = await import("../src/app.ts");
  const { pool: appPool } = await import("../src/db.ts");
  const { signAccessToken } = await import("../src/middleware/auth.middleware.ts");
  const { grantAdmin } = await import("../scripts/make-admin.ts");
  pool = appPool;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api/admin`;

  const inserted = await pool.query<{ id: number }>(
    `INSERT INTO users (email, username, role, password_hash) VALUES
       ('owner@example.test', 'Owner', 'user', 'secret-hash'), ('driver@example.test', 'Driver Dana', 'user', NULL)
     RETURNING id`,
  );
  const [owner, driver] = inserted.rows.map((row) => row.id) as [number, number];
  const call = (actor: number, route: string, init: RequestInit = {}) =>
    fetch(`${base}${route}`, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${signAccessToken(actor)}` } });
  const setRole = (actor: number, target: number, role: string) =>
    call(actor, `/users/${target}/role`, { method: "PATCH", body: JSON.stringify({ role }) });
  const roleOf = async (id: number) => (await pool!.query<{ role: string }>(`SELECT role FROM users WHERE id = $1`, [id])).rows[0]?.role;

  await t.test("the command-line bootstrap grants the first admin and is audited", async () => {
    assert.equal(await grantAdmin("OWNER@example.test"), "granted");
    assert.equal(await roleOf(owner), "admin");
    const log = await (await call(owner, "/role-changes")).json();
    assert.equal(log.data[0].userEmail, "owner@example.test");
    assert.equal(log.data[0].changedById, null);
  });

  await t.test("search is case-insensitive and never exposes secrets", async () => {
    const body = await (await call(owner, "/users?query=dana")).json();
    assert.equal(body.data.total, 1);
    assert.equal(body.data.items[0].email, "driver@example.test");
    assert.equal(body.data.items[0].authProvider, "email");
    assert.equal(JSON.stringify(body).includes("secret-hash"), false);
    assert.equal(JSON.stringify(body).toLowerCase().includes("firebase"), false);
  });

  await t.test("promotion takes effect at once, is audited, and notifies the user", async () => {
    assert.equal((await call(driver, "/users")).status, 403);
    const response = await setRole(owner, driver, "admin");
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.role, "admin");
    assert.equal((await call(driver, "/users")).status, 200);
    const log = await (await call(owner, "/role-changes")).json();
    assert.deepEqual(
      { user: log.data[0].userEmail, by: log.data[0].changedByEmail, from: log.data[0].oldRole, to: log.data[0].newRole },
      { user: "driver@example.test", by: "owner@example.test", from: "user", to: "admin" },
    );
    const notes = await pool!.query(`SELECT type, message FROM notifications WHERE user_id = $1`, [driver]);
    assert.deepEqual(notes.rows, [{ type: "role_changed", message: "You are now an admin. You can review reports and manage users." }]);
  });

  await t.test("setting the same role again changes nothing", async () => {
    assert.equal((await setRole(owner, driver, "admin")).status, 200);
    const count = await pool!.query<{ n: number }>(`SELECT count(*)::int AS n FROM role_changes WHERE user_id = $1`, [driver]);
    assert.equal(count.rows[0]?.n, 1);
  });

  await t.test("demotion revokes admin access on the next request", async () => {
    assert.equal((await setRole(driver, owner, "user")).status, 200);
    assert.equal((await call(owner, "/users")).status, 403);
    const latest = await pool!.query(`SELECT message FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 1`, [owner]);
    assert.deepEqual(latest.rows, [{ message: "Your admin access was removed." }]);
  });

  await t.test("the last admin cannot remove their own access", async () => {
    const response = await setRole(driver, driver, "user");
    assert.equal(response.status, 409);
    assert.equal(await roleOf(driver), "admin");
  });

  await t.test("the audit log outlives deleted accounts without keeping their email", async () => {
    await setRole(driver, owner, "admin");
    await pool!.query(`DELETE FROM users WHERE id = $1`, [owner]);
    const log = await (await call(driver, "/role-changes")).json();
    const orphaned = log.data.filter((row: { userId: number | null; changedById: number | null }) => row.userId === null || row.changedById === null);
    assert.ok(orphaned.length >= 3);
    assert.equal(JSON.stringify(log).includes("owner@example.test"), false);
  });
});
