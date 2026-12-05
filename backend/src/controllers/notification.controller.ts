import type { Request, Response } from "express";
import { z } from "zod";
import type { IdParams } from "../middleware/validate.middleware.ts";
import { NotificationModel } from "../models/notification.model.ts";

export const PreferencesBody = z
  .object({ reportReviewed: z.boolean().optional(), reportConfirmed: z.boolean().optional() })
  .strict()
  .refine((prefs) => Object.keys(prefs).length > 0, { message: "Provide at least one preference" });

export const NotificationController = {
  async list(req: Request, res: Response) {
    res.json({ data: await NotificationModel.list(req.user!.id) });
  },

  async markRead(req: Request<IdParams>, res: Response) {
    if (!(await NotificationModel.markRead(req.user!.id, req.params.id))) {
      res.status(404).json({ message: "Notification not found" });
      return;
    }
    res.json({ data: {} });
  },

  async markAllRead(req: Request, res: Response) {
    await NotificationModel.markAllRead(req.user!.id);
    res.json({ data: {} });
  },

  async getPreferences(req: Request, res: Response) {
    const prefs = await NotificationModel.getPreferences(req.user!.id);
    if (!prefs) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ data: prefs });
  },

  async setPreferences(req: Request, res: Response) {
    const prefs = await NotificationModel.setPreferences(req.user!.id, req.body as z.infer<typeof PreferencesBody>);
    if (!prefs) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ data: prefs });
  },
};
