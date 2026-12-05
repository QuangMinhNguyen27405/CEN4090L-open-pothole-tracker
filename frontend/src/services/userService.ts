import axios from "axios";
import { request } from "@/utils/api";
import zod from "zod";

const UserProfileSchema = zod.object({
  data: zod.object({
    id: zod.string(),
    email: zod.string(),
    username: zod.string(),
    role: zod.enum(["user", "admin"]),
    avatarUrl: zod.string().optional(),
    authProvider: zod.enum(["google", "email"]).optional(),
  }),
});

const UserStatsSchema = zod.object({
  data: zod.object({
    potholesDetected: zod.number(),
    totalDetections: zod.number(),
  }),
});

const SuccessMessageSchema = zod.object({
  message: zod.string(),
  data: zod.object({}),
});

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: "user" | "admin";
  avatarUrl?: string;
  authProvider?: "google" | "email";
}

export interface UserStats {
  potholesDetected: number;
  totalDetections: number;
}

export interface UpdateProfilePayload {
  username?: string;
  email?: string;
  avatarUrl?: string;
  currentPassword?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const userService = {
  async getProfile(): Promise<UserProfile> {
    return await request({
      url: "/users/me",
      method: "GET",
      schema: UserProfileSchema,
      options: { includeOnlyDataField: true },
    });
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    return await request({
      url: "/users/me",
      method: "PUT",
      data: payload,
      schema: UserProfileSchema,
      options: { includeOnlyDataField: true },
    });
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await request({
      url: "/users/me/password",
      method: "PUT",
      data: payload,
      schema: SuccessMessageSchema,
    });
  },

  async deleteAccount(confirmation: { password?: string; confirmEmail?: string }): Promise<void> {
    await request({
      url: "/users/me",
      method: "DELETE",
      data: confirmation,
      schema: SuccessMessageSchema,
    });
  },

  async exportData(): Promise<Blob> {
    const response = await axios.get(`${import.meta.env.VITE_API_URL || ""}/api/users/me/export`, {
      withCredentials: true,
      responseType: "blob",
      timeout: 30000,
    });
    return response.data as Blob;
  },

  async getStats(): Promise<UserStats> {
    return await request({
      url: "/users/me/stats",
      method: "GET",
      schema: UserStatsSchema,
      options: { includeOnlyDataField: true },
    });
  },
};
