import { pool } from "../db.ts";

export type Role = "user" | "admin";

export type User = {
  id: number;
  email: string;
  username: string;
  role: Role;
  avatarUrl: string | null;
  firebaseUid: string | null;
  isActive: boolean;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

export type UserWithPassword = User & { passwordHash: string | null };

export const USER_COLUMNS = `
  id,
  email,
  username,
  role,
  avatar_url AS "avatarUrl",
  firebase_uid AS "firebaseUid",
  is_active AS "isActive",
  token_version AS "tokenVersion",
  created_at AS "createdAt",
  updated_at AS "updatedAt"`;

export const UserModel = {
  findById: async (id: number): Promise<User | null> => {
    const { rows } = await pool.query<User>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
      [id]
    );
    return rows[0] ?? null;
  },

  findByIdWithPassword: async (id: number): Promise<UserWithPassword | null> => {
    const { rows } = await pool.query<UserWithPassword>(
      `SELECT ${USER_COLUMNS}, password_hash AS "passwordHash"
       FROM users WHERE id = $1`,
      [id]
    );
    return rows[0] ?? null;
  },

  findByEmail: async (email: string): Promise<UserWithPassword | null> => {
    const { rows } = await pool.query<UserWithPassword>(
      `SELECT ${USER_COLUMNS}, password_hash AS "passwordHash"
       FROM users WHERE lower(email) = lower($1)`,
      [email]
    );
    return rows[0] ?? null;
  },

  create: async (data: {
    email: string;
    username: string;
    passwordHash?: string | null;
    firebaseUid?: string | null;
    avatarUrl?: string | null;
    termsVersion: string;
  }): Promise<User> => {
    const { rows } = await pool.query<User>(
      `INSERT INTO users (email, username, password_hash, firebase_uid, avatar_url, terms_version, terms_accepted_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       RETURNING ${USER_COLUMNS}`,
      [
        data.email,
        data.username,
        data.passwordHash ?? null,
        data.firebaseUid ?? null,
        data.avatarUrl ?? null,
        data.termsVersion,
      ]
    );
    return rows[0]!;
  },

  update: async (
    id: number,
    data: { username?: string; email?: string; avatarUrl?: string }
  ): Promise<User | null> => {
    const { rows } = await pool.query<User>(
      `UPDATE users SET
         username = COALESCE($2, username),
         email = COALESCE($3, email),
         avatar_url = COALESCE($4, avatar_url),
         updated_at = now()
       WHERE id = $1 AND is_active
       RETURNING ${USER_COLUMNS}`,
      [id, data.username ?? null, data.email ?? null, data.avatarUrl ?? null]
    );
    return rows[0] ?? null;
  },

  setPassword: async (id: number, passwordHash: string): Promise<number> => {
    const { rows } = await pool.query<{ tokenVersion: number }>(
      `UPDATE users SET password_hash = $2, token_version = token_version + 1, updated_at = now()
       WHERE id = $1 RETURNING token_version AS "tokenVersion"`,
      [id, passwordHash]
    );
    return rows[0]?.tokenVersion ?? 0;
  },

  setRole: async (id: number, role: Role): Promise<void> => {
    await pool.query(
      `UPDATE users SET role = $2, updated_at = now() WHERE id = $1`,
      [id, role]
    );
  },

  deactivate: async (id: number): Promise<boolean> => {
    const { rowCount } = await pool.query(
      `UPDATE users SET is_active = false, updated_at = now()
       WHERE id = $1 AND is_active`,
      [id]
    );
    return rowCount === 1;
  },

  // Reports, detections, and reviews keep their data with the user link set to NULL by the foreign keys.
  deleteAccount: async (id: number): Promise<"deleted" | "last-admin" | "missing"> => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Locking the admin rows serializes concurrent deletions so two admins cannot both remove themselves.
      const { rows } = await client.query<{ id: number; role: Role }>(
        `SELECT id, role FROM users WHERE role = 'admin' OR id = $1 FOR UPDATE`,
        [id]
      );
      const target = rows.find((row) => row.id === id);
      if (!target) {
        await client.query("ROLLBACK");
        return "missing";
      }
      if (target.role === "admin" && rows.filter((row) => row.role === "admin").length === 1) {
        await client.query("ROLLBACK");
        return "last-admin";
      }
      await client.query(`DELETE FROM users WHERE id = $1`, [id]);
      await client.query("COMMIT");
      return "deleted";
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  exportData: async (id: number) => {
    const [profile, potholes, detections, confirmations] = await Promise.all([
      pool.query(
        `SELECT email, username, role, avatar_url AS "avatarUrl",
           CASE WHEN firebase_uid IS NULL THEN 'email' ELSE 'google' END AS "signInMethod",
           terms_version AS "termsVersion", terms_accepted_at AS "termsAcceptedAt",
           created_at AS "createdAt", updated_at AS "updatedAt"
         FROM users WHERE id = $1`,
        [id]
      ),
      pool.query(
        `SELECT id, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
           confidence, detection_count AS "detectionCount", review_status AS "reviewStatus",
           created_at AS "createdAt"
         FROM potholes WHERE reported_by = $1 ORDER BY id`,
        [id]
      ),
      pool.query(
        `SELECT id, pothole_id AS "potholeId", ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
           confidence, gps_accuracy AS "gpsAccuracy", captured_at AS "capturedAt",
           CASE WHEN image_path IS NULL THEN NULL ELSE '/api/uploads/' || image_path END AS "imageUrl"
         FROM detections WHERE user_id = $1 ORDER BY id`,
        [id]
      ),
      pool.query(
        `SELECT pothole_id AS "potholeId", still_there AS "stillThere", created_at AS "createdAt"
         FROM confirmations WHERE user_id = $1 ORDER BY created_at`,
        [id]
      ),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      profile: profile.rows[0] ?? null,
      potholesReported: potholes.rows,
      detections: detections.rows,
      confirmations: confirmations.rows,
    };
  },

  getStats: async (
    id: number
  ): Promise<{ potholesDetected: number; totalDetections: number; confirmations: number }> => {
    const { rows } = await pool.query(
      `SELECT
         (SELECT count(*) FROM potholes WHERE reported_by = $1)::int AS "potholesDetected",
         (SELECT count(*) FROM detections WHERE user_id = $1)::int AS "totalDetections",
         (SELECT count(*) FROM confirmations WHERE user_id = $1)::int AS "confirmations"`,
      [id]
    );
    return rows[0];
  },
};
