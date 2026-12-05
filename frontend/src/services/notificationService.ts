import zod from "zod";
import { request } from "@/utils/api";

const NotificationSchema = zod.object({
  id: zod.number(),
  type: zod.enum(["report_reviewed", "report_confirmed", "role_changed"]),
  message: zod.string(),
  potholeId: zod.number().nullable(),
  read: zod.boolean(),
  createdAt: zod.string(),
});

const InboxSchema = zod.object({
  data: zod.object({ items: zod.array(NotificationSchema), unreadCount: zod.number().int().nonnegative() }),
});

const PreferencesSchema = zod.object({
  data: zod.object({ reportReviewed: zod.boolean(), reportConfirmed: zod.boolean() }),
});

const EmptySchema = zod.object({ data: zod.object({}) });

export type AppNotification = zod.infer<typeof NotificationSchema>;
export type NotificationPreferences = zod.infer<typeof PreferencesSchema>["data"];

export const notificationService = {
  inbox: () => request({ url: "/notifications", method: "GET", schema: InboxSchema, options: { includeOnlyDataField: true } }),
  markRead: (id: number) => request({ url: `/notifications/${id}/read`, method: "POST", schema: EmptySchema }),
  markAllRead: () => request({ url: "/notifications/read-all", method: "POST", schema: EmptySchema }),
  getPreferences: () => request({ url: "/users/me/notification-preferences", method: "GET", schema: PreferencesSchema, options: { includeOnlyDataField: true } }),
  setPreferences: (prefs: Partial<NotificationPreferences>) =>
    request({ url: "/users/me/notification-preferences", method: "PUT", data: prefs, schema: PreferencesSchema, options: { includeOnlyDataField: true } }),
};
