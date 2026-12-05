import type { Request, Response } from "express";
import { z } from "zod";
import type { IdParams } from "../middleware/validate.middleware.ts";
import { ConfirmationModel } from "../models/confirmation.model.ts";
import { PotholeReviewModel } from "../models/pothole-review.model.ts";
import { UserAdminModel } from "../models/user-admin.model.ts";
import { notifyReporterSafely } from "../services/notification.service.ts";
import { publishPotholeUpdate } from "../services/pothole-events.service.ts";

export const reviewQueueQuery = z.object({
  status: z.enum(["pending", "verified", "rejected"]).default("pending"),
  limit: z.coerce.number().int().positive().max(200).default(50),
});

export const reviewBody = z.object({
  decision: z.enum(["verified", "rejected"]),
});

export const userListQuery = z.object({
  query: z.string().trim().max(100).optional().transform((value) => value || undefined),
  limit: z.coerce.number().int().positive().max(100).default(25),
  offset: z.coerce.number().int().nonnegative().default(0),
});

export const roleBody = z.object({ role: z.enum(["user", "admin"]) });

const ROLE_REFUSALS = {
  missing: { status: 404, message: "User not found" },
  inactive: { status: 409, message: "This account is deactivated." },
  "last-admin": { status: 409, message: "At least one admin is required. Make someone else an admin first." },
} as const;

type ReviewQueueQuery = z.infer<typeof reviewQueueQuery>;
type UserListQuery = z.infer<typeof userListQuery>;
type RoleBody = z.infer<typeof roleBody>;
type ReviewBody = z.infer<typeof reviewBody>;

export const AdminController = {
  async listUsers(req: Request<{}, unknown, unknown, UserListQuery>, res: Response) {
    const { query, limit, offset } = req.query;
    res.json({ data: await UserAdminModel.search({ query, limit, offset }) });
  },

  async changeRole(req: Request<IdParams, unknown, RoleBody>, res: Response) {
    const { outcome, user } = await UserAdminModel.changeRole({ targetId: req.params.id, role: req.body.role, actorId: req.user!.id });
    if (outcome === "changed" || outcome === "unchanged") {
      res.json({ data: user });
      return;
    }
    const refusal = ROLE_REFUSALS[outcome];
    res.status(refusal.status).json({ message: refusal.message });
  },

  async listRoleChanges(_req: Request, res: Response) {
    res.json({ data: await UserAdminModel.recentRoleChanges() });
  },

  async listPotholes(req: Request<{}, unknown, unknown, ReviewQueueQuery>, res: Response) {
    res.json({ data: await PotholeReviewModel.findQueue(req.query) });
  },

  async getPothole(req: Request<IdParams>, res: Response) {
    const { id } = req.params;
    const [pothole, detections, confirmations] = await Promise.all([
      PotholeReviewModel.findById(id),
      PotholeReviewModel.findDetections(id),
      ConfirmationModel.findByPothole(id),
    ]);
    if (!pothole) {
      res.status(404).json({ message: "Pothole not found" });
      return;
    }
    res.json({
      data: {
        ...pothole,
        detections,
        confirmations,
        confirmationSummary: ConfirmationModel.summarize(confirmations),
      },
    });
  },

  async reviewPothole(req: Request<IdParams, unknown, ReviewBody>, res: Response) {
    const reviewed = await PotholeReviewModel.recordDecision({
      id: req.params.id,
      decision: req.body.decision,
      reviewerId: req.user!.id,
    });
    if (!reviewed) {
      res.status(404).json({ message: "Pothole not found" });
      return;
    }
    publishPotholeUpdate();
    await notifyReporterSafely({
      potholeId: req.params.id,
      actorId: req.user!.id,
      type: "report_reviewed",
      message: `A moderator ${req.body.decision} your pothole report.`,
    });
    res.json({ data: reviewed });
  },
};
