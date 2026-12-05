import z from "zod";
import { request } from "@/utils/api";

const ReviewStatusSchema = z.enum(["pending", "verified", "rejected"]);

const ReviewedPotholeSchema = z.object({
  _id: z.union([z.string(), z.number()]).transform(String),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  confidenceScore: z.number().min(0).max(1),
  detectionCount: z.number(),
  images: z.array(z.string()),
  detectedAt: z.string(),
  reviewStatus: ReviewStatusSchema,
  reviewedAt: z.string().nullable(),
});

const ReviewQueueItemSchema = ReviewedPotholeSchema.extend({
  stillThereCount: z.number(),
  notThereCount: z.number(),
});

const ReviewDetailSchema = ReviewedPotholeSchema.extend({
  detections: z.array(
    z.object({
      id: z.number(),
      confidence: z.number(),
      modelVersion: z.string(),
      gpsAccuracy: z.number().nullable(),
      capturedAt: z.string(),
    }),
  ),
  confirmations: z.array(
    z.object({
      userId: z.number(),
      username: z.string().nullable().optional(),
      status: z.enum(["still_there", "not_there"]),
      confirmedAt: z.string(),
    }),
  ),
  confirmationSummary: z.object({
    still_there: z.number(),
    not_there: z.number(),
    total: z.number(),
  }),
});

const RoleSchema = z.enum(["user", "admin"]);

const ManagedUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  username: z.string(),
  role: RoleSchema,
  isActive: z.boolean(),
  authProvider: z.enum(["email", "google"]),
  createdAt: z.string(),
});

const RoleChangeSchema = z.object({
  id: z.number(),
  userId: z.number().nullable(),
  userEmail: z.string().nullable(),
  changedById: z.number().nullable(),
  changedByEmail: z.string().nullable(),
  oldRole: RoleSchema,
  newRole: RoleSchema,
  createdAt: z.string(),
});

export type ManagedUser = z.infer<typeof ManagedUserSchema>;
export type RoleChange = z.infer<typeof RoleChangeSchema>;
export type Role = z.infer<typeof RoleSchema>;
export const USERS_PAGE_SIZE = 20;

export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;
export type ReviewDecision = Exclude<ReviewStatus, "pending">;
export type ReviewQueueItem = z.infer<typeof ReviewQueueItemSchema>;
export type ReviewDetail = z.infer<typeof ReviewDetailSchema>;

export const adminService = {
  listUsers: (query: string, page: number): Promise<{ items: ManagedUser[]; total: number }> =>
    request({
      method: "GET",
      url: "/admin/users",
      data: { query: query || undefined, limit: USERS_PAGE_SIZE, offset: page * USERS_PAGE_SIZE },
      schema: z.object({ data: z.object({ items: z.array(ManagedUserSchema), total: z.number() }) }),
      options: { includeOnlyDataField: true },
    }),

  setRole: (id: number, role: Role): Promise<ManagedUser> =>
    request({
      method: "PATCH",
      url: `/admin/users/${id}/role`,
      data: { role },
      schema: z.object({ data: ManagedUserSchema }),
      options: { includeOnlyDataField: true },
    }),

  roleChanges: (): Promise<RoleChange[]> =>
    request({
      method: "GET",
      url: "/admin/role-changes",
      schema: z.object({ data: z.array(RoleChangeSchema) }),
      options: { includeOnlyDataField: true },
    }),

  getQueue: (status: ReviewStatus): Promise<ReviewQueueItem[]> =>
    request({
      method: "GET",
      url: "/admin/potholes",
      data: { status, limit: 100 },
      schema: z.object({ data: z.array(ReviewQueueItemSchema) }),
      options: { includeOnlyDataField: true },
    }),

  getPothole: (id: string): Promise<ReviewDetail> =>
    request({
      method: "GET",
      url: `/admin/potholes/${encodeURIComponent(id)}`,
      schema: z.object({ data: ReviewDetailSchema }),
      options: { includeOnlyDataField: true },
    }),

  review: (id: string, decision: ReviewDecision) =>
    request({
      method: "PATCH",
      url: `/admin/potholes/${encodeURIComponent(id)}/review`,
      data: { decision },
      schema: z.object({ data: ReviewedPotholeSchema }),
      options: { includeOnlyDataField: true },
    }),
};
