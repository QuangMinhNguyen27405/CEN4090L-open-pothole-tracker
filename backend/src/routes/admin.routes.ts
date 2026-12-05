import { Router } from "express";
import {
  AdminController,
  reviewBody,
  reviewQueueQuery,
  roleBody,
  userListQuery,
} from "../controllers/admin.controller.ts";
import { authenticate, requireAdmin } from "../middleware/auth.middleware.ts";
import { idParams, validate } from "../middleware/validate.middleware.ts";
import { roleChangeLimit } from "../middleware/rate-limit.middleware.ts";

export const adminRouter = Router();

adminRouter.use(authenticate, requireAdmin);

adminRouter.get(
  "/potholes",
  validate({ query: reviewQueueQuery }),
  AdminController.listPotholes,
);
adminRouter.get(
  "/potholes/:id",
  validate({ params: idParams }),
  AdminController.getPothole,
);
adminRouter.patch(
  "/potholes/:id/review",
  validate({ params: idParams, body: reviewBody }),
  AdminController.reviewPothole,
);
adminRouter.get("/users", validate({ query: userListQuery }), AdminController.listUsers);
adminRouter.patch(
  "/users/:id/role",
  validate({ params: idParams, body: roleBody }),
  roleChangeLimit,
  AdminController.changeRole,
);
adminRouter.get("/role-changes", AdminController.listRoleChanges);
