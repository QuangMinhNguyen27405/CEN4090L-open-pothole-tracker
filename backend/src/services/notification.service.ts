import { NotificationModel, type NotificationType } from "../models/notification.model.ts";

// Notifications are a side effect; failing to record one must not undo or fail the action that caused it.
export async function notifyReporterSafely(options: { potholeId: number; actorId: number; type: NotificationType; message: string }) {
  try {
    await NotificationModel.notifyReporter(options);
  } catch (error) {
    console.error("Could not record notification:", error);
  }
}
