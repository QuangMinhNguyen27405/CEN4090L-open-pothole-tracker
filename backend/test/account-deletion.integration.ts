import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import path from "node:path";
import { test } from "node:test";
import bcrypt from "bcrypt";
import pg, { type Pool } from "pg";

// Set POSTGIS_TEST_ADMIN_URL to a PostgreSQL connection that can CREATE DATABASE.
// This suite creates a uniquely named database, loads schema.sql, and drops it afterward.
test("account deletion and export against an isolated database", async (t) => {
  const adminUrl = process.env.POSTGIS_TEST_ADMIN_URL;
  assert.ok(adminUrl, "Set POSTGIS_TEST_ADMIN_URL to run PostGIS integration tests");
  const dbName = `account_it_${randomBytes(6).toString("hex")}`;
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
  process.env.JWT_SECRET = "account-integration-test-secret";
  const { app } = await import("../src/app.ts");
  const { pool: appPool } = await import("../src/db.ts");
  const { signAccessToken } = await import("../src/middleware/auth.middleware.ts");
  pool = appPool;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api/users/me`;

  const hash = await bcrypt.hash("leaving-pass", 4);
  const users = await pool.query<{ id: number }>(
    `INSERT INTO users (email, username, password_hash, role) VALUES
       ('leaving@example.test', 'Leaver', $1, 'user'), ('staying@example.test', 'Stayer', NULL, 'admin')
     RETURNING id`,
    [hash],
  );
  const [leaver, stayer] = users.rows.map((row) => row.id) as [number, number];
  const pothole = await pool.query<{ id: number }>(
    `INSERT INTO potholes (location, confidence, reported_by)
     VALUES (ST_SetSRID(ST_MakePoint(-84.28, 30.44), 4326)::geography, 0.9, $1) RETURNING id`,
    [leaver],
  );
  const potholeId = pothole.rows[0]!.id;
  await pool.query(
    `INSERT INTO detections (pothole_id, location, confidence, model_version, captured_at, user_id, image_path)
     VALUES ($1, ST_SetSRID(ST_MakePoint(-84.28, 30.44), 4326)::geography, 0.9, 'it', now(), $2, 'detection-1.jpg')`,
    [potholeId, leaver],
  );
  await pool.query(`INSERT INTO confirmations (pothole_id, user_id, still_there) VALUES ($1, $2, true), ($1, $3, false)`, [potholeId, leaver, stayer]);

  const auth = { Authorization: `Bearer ${signAccessToken(leaver)}` };
  const exported = await fetch(`${base}/export`, { headers: auth });
  assert.equal(exported.status, 200);
  const data = await exported.json() as {
    profile: { email: string; passwordHash?: string };
    potholesReported: Array<{ id: number }>;
    detections: Array<{ potholeId: number; imageUrl: string | null }>;
    confirmations: Array<{ potholeId: number; stillThere: boolean; createdAt: string }>;
  };
  assert.equal(data.profile.email, "leaving@example.test");
  assert.equal(data.profile.passwordHash, undefined);
  assert.deepEqual(data.potholesReported.map((p) => p.id), [potholeId]);
  assert.deepEqual(data.detections.map((d) => [d.potholeId, d.imageUrl]), [[potholeId, "/api/uploads/detection-1.jpg"]]);
  assert.deepEqual(data.confirmations, [{ potholeId, stillThere: true, createdAt: data.confirmations[0]!.createdAt }]);

  const deleted = await fetch(base, { method: "DELETE", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ password: "leaving-pass" }) });
  assert.equal(deleted.status, 200);

  assert.equal((await pool.query(`SELECT 1 FROM users WHERE id = $1`, [leaver])).rowCount, 0);
  assert.equal((await pool.query(`SELECT 1 FROM confirmations WHERE user_id = $1`, [leaver])).rowCount, 0);
  assert.equal((await pool.query(`SELECT 1 FROM confirmations WHERE user_id = $1`, [stayer])).rowCount, 1);
  const kept = await pool.query<{ reported_by: number | null }>(`SELECT reported_by FROM potholes WHERE id = $1`, [potholeId]);
  assert.deepEqual(kept.rows, [{ reported_by: null }]);
  const keptDetection = await pool.query<{ user_id: number | null }>(`SELECT user_id FROM detections WHERE pothole_id = $1`, [potholeId]);
  assert.deepEqual(keptDetection.rows, [{ user_id: null }]);

  const lastAdmin = await fetch(base, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${signAccessToken(stayer)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ confirmEmail: "staying@example.test" }),
  });
  assert.equal(lastAdmin.status, 409);
  assert.equal((await pool.query(`SELECT 1 FROM users WHERE id = $1`, [stayer])).rowCount, 1);
});
