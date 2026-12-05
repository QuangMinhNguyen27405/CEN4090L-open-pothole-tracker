import { pool } from "../db.ts";
import type { Role } from "./user.model.ts";

export type ManagedUser = {
  id: number;
  email: string;
  username: string;
  role: Role;
  isActive: boolean;
  authProvider: "email" | "google";
  createdAt: string;
};

export type RoleChange = {
  id: number;
  userId: number | null;
  userEmail: string | null;
  changedById: number | null;
  changedByEmail: string | null;
  oldRole: Role;
  newRole: Role;
  createdAt: string;
};

export type ChangeRoleOutcome = "changed" | "unchanged" | "missing" | "inactive" | "last-admin";

const MANAGED_COLUMNS = `id, email, username, role, is_active AS "isActive",
  CASE WHEN firebase_uid IS NULL THEN 'email' ELSE 'google' END AS "authProvider",
  created_at AS "createdAt"`;

const ROLE_NOTICES: Record<Role, string> = {
  admin: "You are now an admin. You can review reports and manage users.",
  user: "Your admin access was removed.",
};

const AUDIT_LIMIT = 50;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

export const UserAdminModel = {
  search: async (options: { query?: string; limit: number; offset: number }): Promise<{ items: ManagedUser[]; total: number }> => {
    const pattern = options.query ? `%${escapeLike(options.query)}%` : null;
    const where = `WHERE $1::text IS NULL OR email ILIKE $1 OR username ILIKE $1`;
    const [items, total] = await Promise.all([
      pool.query<ManagedUser>(
        `SELECT ${MANAGED_COLUMNS} FROM users ${where}
         ORDER BY (role = 'admin') DESC, lower(username), id LIMIT $2 OFFSET $3`,
        [pattern, options.limit, options.offset],
      ),
      pool.query<{ count: number }>(`SELECT count(*)::int AS count FROM users ${where}`, [pattern]),
    ]);
    return { items: items.rows, total: total.rows[0]?.count ?? 0 };
  },

  // actorId is null for the command-line bootstrap, which has no signed-in admin.
  changeRole: async (options: { targetId: number; role: Role; actorId: number | null }): Promise<{ outcome: ChangeRoleOutcome; user: ManagedUser | null }> => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Locking every admin row serializes concurrent demotions so two admins cannot remove each other and leave none.
      const { rows } = await client.query<{ id: number; role: Role; isActive: boolean }>(
        `SELECT id, role, is_active AS "isActive" FROM users WHERE role = 'admin' OR id = $1 ORDER BY id FOR UPDATE`,
        [options.targetId],
      );
      const target = rows.find((row) => row.id === options.targetId);
      const finish = async (outcome: ChangeRoleOutcome) => {
        const user = target ? (await client.query<ManagedUser>(`SELECT ${MANAGED_COLUMNS} FROM users WHERE id = $1`, [target.id])).rows[0] ?? null : null;
        await client.query(outcome === "changed" ? "COMMIT" : "ROLLBACK");
        return { outcome, user };
      };
      if (!target) return await finish("missing");
      if (!target.isActive) return await finish("inactive");
      if (target.role === options.role) return await finish("unchanged");
      const activeAdmins = rows.filter((row) => row.role === "admin" && row.isActive).length;
      if (target.role === "admin" && activeAdmins <= 1) return await finish("last-admin");

      await client.query(`UPDATE users SET role = $2, updated_at = now() WHERE id = $1`, [target.id, options.role]);
      await client.query(
        `INSERT INTO role_changes (user_id, changed_by, old_role, new_role) VALUES ($1, $2, $3, $4)`,
        [target.id, options.actorId, target.role, options.role],
      );
      // Security-relevant account changes are always announced, so this ignores notification preferences.
      await client.query(
        `INSERT INTO notifications (user_id, type, message) VALUES ($1, 'role_changed', $2)`,
        [target.id, ROLE_NOTICES[options.role]],
      );
      return await finish("changed");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  recentRoleChanges: async (): Promise<RoleChange[]> => {
    const { rows } = await pool.query<RoleChange>(
      `SELECT rc.id, rc.user_id AS "userId", target.email AS "userEmail",
         rc.changed_by AS "changedById", actor.email AS "changedByEmail",
         rc.old_role AS "oldRole", rc.new_role AS "newRole", rc.created_at AS "createdAt"
       FROM role_changes rc
       LEFT JOIN users target ON target.id = rc.user_id
       LEFT JOIN users actor ON actor.id = rc.changed_by
       ORDER BY rc.created_at DESC, rc.id DESC LIMIT $1`,
      [AUDIT_LIMIT],
    );
    return rows;
  },
};
