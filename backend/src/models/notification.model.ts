import { pool } from "../db.ts";

export type NotificationType = "report_reviewed" | "report_confirmed" | "role_changed";

export type Notification = {
  id: number;
  type: NotificationType;
  message: string;
  potholeId: number | null;
  read: boolean;
  createdAt: string;
};

export type NotificationPreferences = { reportReviewed: boolean; reportConfirmed: boolean };

const LIST_LIMIT = 30;

export const NotificationModel = {
  // Skips the reporter's own actions, deleted reporters, and anyone who turned this type off.
  notifyReporter: async (options: { potholeId: number; actorId: number; type: NotificationType; message: string }): Promise<void> => {
    await pool.query(
      `INSERT INTO notifications (user_id, type, pothole_id, message)
       SELECT u.id, $3, p.id, $4
       FROM potholes p JOIN users u ON u.id = p.reported_by
       WHERE p.id = $1 AND u.id <> $2 AND u.is_active
         AND CASE $3 WHEN 'report_reviewed' THEN u.notify_report_reviewed ELSE u.notify_report_confirmed END`,
      [options.potholeId, options.actorId, options.type, options.message],
    );
  },

  list: async (userId: number): Promise<{ items: Notification[]; unreadCount: number }> => {
    const [items, unread] = await Promise.all([
      pool.query<Notification>(
        `SELECT id, type, message, pothole_id AS "potholeId", read_at IS NOT NULL AS read, created_at AS "createdAt"
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
        [userId, LIST_LIMIT],
      ),
      pool.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL`,
        [userId],
      ),
    ]);
    return { items: items.rows, unreadCount: unread.rows[0]?.count ?? 0 };
  },

  markRead: async (userId: number, id: number): Promise<boolean> => {
    const { rowCount } = await pool.query(
      `UPDATE notifications SET read_at = coalesce(read_at, now()) WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return rowCount === 1;
  },

  markAllRead: async (userId: number): Promise<void> => {
    await pool.query(`UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`, [userId]);
  },

  getPreferences: async (userId: number): Promise<NotificationPreferences | null> => {
    const { rows } = await pool.query<NotificationPreferences>(
      `SELECT notify_report_reviewed AS "reportReviewed", notify_report_confirmed AS "reportConfirmed"
       FROM users WHERE id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  },

  setPreferences: async (userId: number, prefs: Partial<NotificationPreferences>): Promise<NotificationPreferences | null> => {
    const { rows } = await pool.query<NotificationPreferences>(
      `UPDATE users SET
         notify_report_reviewed = coalesce($2, notify_report_reviewed),
         notify_report_confirmed = coalesce($3, notify_report_confirmed),
         updated_at = now()
       WHERE id = $1
       RETURNING notify_report_reviewed AS "reportReviewed", notify_report_confirmed AS "reportConfirmed"`,
      [userId, prefs.reportReviewed ?? null, prefs.reportConfirmed ?? null],
    );
    return rows[0] ?? null;
  },
};
