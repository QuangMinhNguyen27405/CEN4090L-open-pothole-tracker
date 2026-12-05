import { Router } from "express";
import { NotificationController } from "../controllers/notification.controller.ts";
import { authenticate } from "../middleware/auth.middleware.ts";
import { idParams, validate } from "../middleware/validate.middleware.ts";

export const notificationRouter = Router();

notificationRouter.get("/", authenticate, NotificationController.list);
notificationRouter.post("/read-all", authenticate, NotificationController.markAllRead);
notificationRouter.post("/:id/read", authenticate, validate({ params: idParams }), NotificationController.markRead);
