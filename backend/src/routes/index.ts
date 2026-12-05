import { Router } from "express";
import { potholeRouter } from "./pothole.routes.ts";
import { detectionRouter } from "./detection.routes.ts";
import { healthRouter } from "./health.routes.ts";
import { authRouter } from "./auth.routes.ts";
import { userRouter } from "./user.routes.ts";
import { nearbyPotholesRouter } from "./nearby-potholes.routes.ts";
import { eventsRouter } from "./events.routes.ts";
import { adminRouter } from "./admin.routes.ts";
import { notificationRouter } from "./notification.routes.ts";

export const router = Router();

router.use("/potholes/nearby", nearbyPotholesRouter);
router.use("/potholes", potholeRouter);
router.use("/detections", detectionRouter);
router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/users", userRouter);
router.use("/events", eventsRouter);
router.use("/admin", adminRouter);
router.use("/notifications", notificationRouter);
