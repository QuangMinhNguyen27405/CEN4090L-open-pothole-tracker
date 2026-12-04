import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import { access, readFile, rm } from "node:fs/promises";
import type { Server } from "node:http";
import path from "node:path";
import { test } from "node:test";
import pg, { type Pool } from "pg";
import sharp from "sharp";

// Set POSTGIS_TEST_ADMIN_URL to a PostgreSQL connection that can CREATE DATABASE.
// This suite creates a uniquely named database, loads schema.sql, and drops it afterward.
test("PostGIS report flows against an isolated database", async (t) => {
  const adminUrl = process.env.POSTGIS_TEST_ADMIN_URL;
  assert.ok(adminUrl, "Set POSTGIS_TEST_ADMIN_URL to run PostGIS integration tests");
  const dbName = `pothole_it_${randomBytes(6).toString("hex")}`;
  const testUrl = new URL(adminUrl);
  testUrl.pathname = `/${dbName}`;

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  let created = false;
  let pool: Pool | undefined;
  let server: Server | undefined;
  let uploadedFile: string | undefined;
  t.after(async () => {
    if (server) await new Promise<void>((resolve, reject) =>
      server!.close((error) => error ? reject(error) : resolve()));
    if (pool) await pool.end();
    if (uploadedFile) await rm(uploadedFile, { force: true });
    if (created) await admin.query(`DROP DATABASE "${dbName}" WITH (FORCE)`);
    await admin.end();
  });

  await admin.query(`CREATE DATABASE "${dbName}"`);
  created = true;
  const setup = new pg.Client({ connectionString: testUrl.toString() });
  try {
    await setup.connect();
    const schema = await readFile(path.join(import.meta.dirname, "..", "db", "schema.sql"), "utf8");
    await setup.query(schema);
  } finally {
    await setup.end();
  }

  process.env.DATABASE_URL = testUrl.toString();
  process.env.JWT_SECRET = "postgis-integration-test-secret";
  const { app } = await import("../src/app.ts");
  const { pool: appPool } = await import("../src/db.ts");
  const { signAccessToken } = await import("../src/middleware/auth.middleware.ts");
  const { UPLOAD_DIR } = await import("../src/storage.ts");
  pool = appPool;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;

  const users = await pool.query<{ id: number }>(
    `INSERT INTO users (email, username) VALUES
      ('postgis-one@example.test', 'One'), ('postgis-two@example.test', 'Two')
     RETURNING id`,
  );
  const [firstUser, secondUser] = users.rows.map((row) => row.id);
  assert.ok(firstUser && secondUser);
  const firstAuth = { Authorization: `Bearer ${signAccessToken(firstUser)}` };
  const secondAuth = { Authorization: `Bearer ${signAccessToken(secondUser)}` };

  async function json(route: string, init: RequestInit = {}, status = 200) {
    const response = await fetch(base + route, init);
    const body: any = await response.json();
    assert.equal(response.status, status, `${route}: ${JSON.stringify(body)}`);
    return body;
  }
  async function detection(lat: number, lng: number, confidence: number) {
    return json("/api/detections", {
      method: "POST",
      headers: { ...firstAuth, "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng, confidence, modelVersion: "integration-test",
        gpsAccuracy: 5, capturedAt: new Date().toISOString() }),
    }, 201);
  }

  // Keep test upload names far from normal IDs and refuse to replace an existing file.
  const imageIdSeed = randomInt(100_000_000, 2_000_000_000);
  await pool.query(`ALTER SEQUENCE detections_id_seq RESTART WITH ${imageIdSeed}`);
  const lat = 30.4;
  const lng = -84.3;
  const first = await detection(lat, lng, 0.7);
  assert.ok(Number.isInteger(first.id));
  assert.ok(Number.isInteger(first.pothole.id));
  const potholeId = first.pothole.id as number;

  const candidateFile = path.join(UPLOAD_DIR, `detection-${first.id}.jpg`);
  await assert.rejects(access(candidateFile), { code: "ENOENT" });
  uploadedFile = candidateFile;
  const image = await sharp({ create: { width: 8, height: 8, channels: 3,
    background: "#222222" } }).jpeg().toBuffer();
  const upload = await json(`/api/detections/${first.id}/image`, {
    method: "PUT", headers: { ...firstAuth, "Content-Type": "image/jpeg" }, body: image,
  });
  assert.equal(upload.image_url, `/api/uploads/detection-${first.id}.jpg`);
  const photo = await fetch(base + upload.image_url);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("content-type"), "image/jpeg");
  const detectionRow = await pool.query(
    "SELECT pothole_id, user_id, image_path, model_version FROM detections WHERE id = $1",
    [first.id],
  );
  assert.deepEqual(detectionRow.rows[0], {
    pothole_id: potholeId, user_id: firstUser,
    image_path: `detection-${first.id}.jpg`, model_version: "integration-test",
  });

  const list = await json("/api/potholes?limit=100");
  assert.ok(list.data.some((row: { _id: number; images: string[] }) =>
    row._id === potholeId && row.images.includes(upload.image_url)));
  const detail = await json(`/api/potholes/${potholeId}`);
  assert.equal(detail.id, potholeId);
  assert.equal(detail.lat, lat);
  assert.equal(detail.lng, lng);
  assert.deepEqual(detail.image_urls, [upload.image_url]);

  // Geography uses meters. These points are safely inside and outside 10 m.
  const inside = await detection(lat + 8 / 111_195, lng, 0.85);
  assert.equal(inside.pothole.id, potholeId);
  const outside = await detection(lat + 12 / 111_195, lng, 0.75);
  assert.notEqual(outside.pothole.id, potholeId);
  const otherId = outside.pothole.id as number;
  const merged = await pool.query(
    "SELECT detection_count, confidence FROM potholes WHERE id = $1", [potholeId]);
  assert.equal(merged.rows[0].detection_count, 2);
  assert.ok(Math.abs(merged.rows[0].confidence - 0.85) < 0.00001);
  const detections = await pool.query("SELECT count(*)::int AS count FROM detections");
  assert.equal(detections.rows[0].count, 3);

  const nearby10 = await json(`/api/potholes/nearby?latitude=${lat}&longitude=${lng}&radiusMeters=10&limit=100`);
  assert.deepEqual(nearby10.map((row: { _id: number }) => row._id), [potholeId]);
  const nearby20 = await json(`/api/potholes/nearby?latitude=${lat}&longitude=${lng}&radiusMeters=20&limit=100`);
  assert.deepEqual(new Set(nearby20.map((row: { _id: number }) => row._id)),
    new Set([potholeId, otherId]));

  const decoy = await detection(lat, lng + 0.01, 0.8);
  const alongRoute = await json("/api/potholes/along-route", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ coordinates: [[lng, lat - 0.0001], [lng, lat + 0.0003]],
      bufferMeters: 20 }),
  });
  assert.deepEqual(new Set(alongRoute.map((row: { id: number }) => row.id)),
    new Set([potholeId, otherId]));
  assert.ok(!alongRoute.some((row: { id: number }) => row.id === decoy.pothole.id));

  const yes = await json(`/api/potholes/${potholeId}/confirmations`, {
    method: "POST", headers: { ...firstAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ stillThere: true }),
  });
  assert.deepEqual(yes, { still_there: 1, not_there: 0 });
  const changed = await json(`/api/potholes/${potholeId}/confirmations`, {
    method: "POST", headers: { ...firstAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ stillThere: false }),
  });
  assert.deepEqual(changed, { still_there: 0, not_there: 1 });
  const another = await json(`/api/potholes/${potholeId}/confirmations`, {
    method: "POST", headers: { ...secondAuth, "Content-Type": "application/json" },
    body: JSON.stringify({ stillThere: true }),
  });
  assert.deepEqual(another, { still_there: 1, not_there: 1 });
  const summary = await json(`/api/potholes/${potholeId}/confirmations`, {
    headers: firstAuth,
  });
  assert.deepEqual(summary, { still_there: 1, not_there: 1, my_response: false });
  const confirmationRows = await pool.query(
    "SELECT count(*)::int AS count FROM confirmations WHERE pothole_id = $1",
    [potholeId],
  );
  assert.equal(confirmationRows.rows[0].count, 2);
});
