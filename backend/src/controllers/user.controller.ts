import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import {
  ACCESS_TOKEN_COOKIE,
  accessTokenCookieOptions,
  signAccessToken,
} from "../middleware/auth.middleware.ts";
import { UserModel, type User } from "../models/user.model.ts";
import { Email, HttpsUrl, NewPassword } from "../validation/account.ts";

export const UpdateUserSchema = z
  .object({
    username: z.string().trim().min(2).max(100).optional(),
    avatarUrl: HttpsUrl.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const UpdateMeSchema = z
  .object({
    username: z.string().trim().min(2).max(100).optional(),
    email: Email.optional(),
    avatarUrl: HttpsUrl.optional(),
    currentPassword: z.string().max(200).optional(),
  })
  .refine(({ currentPassword: _password, ...fields }) => Object.keys(fields).length > 0, {
    message: "At least one field must be provided",
  });

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: NewPassword,
});

export const DeleteMeSchema = z.object({
  password: z.string().max(200).optional(),
  confirmEmail: z.string().max(254).optional(),
});

export const toUserResponse = (user: User) => ({
  id: String(user.id),
  email: user.email,
  username: user.username,
  role: user.role,
  avatarUrl: user.avatarUrl ?? "",
  authProvider: user.firebaseUid ? "google" : "email",
});

const canManage = (req: Request, userId: number) =>
  req.user?.id === userId || req.user?.role === "admin";

export const UserController = {
  async getMe(req: Request, res: Response) {
    const user = await UserModel.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ message: "Profile retrieved successfully", data: toUserResponse(user) });
  },

  async updateMe(req: Request, res: Response) {
    const { currentPassword, ...payload } = req.body as z.infer<typeof UpdateMeSchema>;

    if (payload.email) {
      const account = await UserModel.findByIdWithPassword(req.user!.id);
      if (!account) {
        res.status(404).json({ message: "User not found" });
        return;
      }
      if (payload.email === account.email.toLowerCase()) {
        delete payload.email;
      } else if (!account.passwordHash) {
        res.status(400).json({ message: "Google accounts use the email address from Google" });
        return;
      } else if (!currentPassword || !(await bcrypt.compare(currentPassword, account.passwordHash))) {
        res.status(400).json({ message: "Enter your current password to change your email" });
        return;
      }
    }

    if (payload.email) {
      const existing = await UserModel.findByEmail(payload.email);
      if (existing && existing.id !== req.user!.id) {
        res.status(400).json({ message: "Email already in use" });
        return;
      }
    }

    const updated = await UserModel.update(req.user!.id, payload);
    if (!updated) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ message: "Profile updated successfully", data: toUserResponse(updated) });
  },

  async changePassword(req: Request, res: Response) {
    const { currentPassword, newPassword } = req.body as z.infer<typeof ChangePasswordSchema>;

    const user = await UserModel.findByIdWithPassword(req.user!.id);
    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    if (!user.passwordHash) {
      res.status(400).json({ message: "Cannot change password for Google accounts" });
      return;
    }
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      res.status(400).json({ message: "Current password is incorrect" });
      return;
    }

    const tokenVersion = await UserModel.setPassword(user.id, await bcrypt.hash(newPassword, 10));
    res
      .cookie(ACCESS_TOKEN_COOKIE, signAccessToken(user.id, tokenVersion), accessTokenCookieOptions)
      .json({ message: "Password changed. Other devices have been signed out.", data: {} });
  },

  async deleteMe(req: Request, res: Response) {
    const { password, confirmEmail } = req.body as z.infer<typeof DeleteMeSchema>;
    const account = await UserModel.findByIdWithPassword(req.user!.id);
    if (!account) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    const confirmed = account.passwordHash
      ? Boolean(password) && (await bcrypt.compare(password!, account.passwordHash))
      : confirmEmail?.trim().toLowerCase() === account.email.toLowerCase();
    if (!confirmed) {
      res.status(400).json({
        message: account.passwordHash
          ? "Enter your current password to delete your account"
          : "Type your account email to confirm deletion",
      });
      return;
    }

    const result = await UserModel.deleteAccount(account.id);
    if (result === "last-admin") {
      res.status(409).json({ message: "You are the only admin. Make another user an admin before deleting your account." });
      return;
    }
    if (result === "missing") {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res
      .clearCookie(ACCESS_TOKEN_COOKIE, accessTokenCookieOptions)
      .json({ message: "Your account and personal data were deleted.", data: {} });
  },

  async exportMe(req: Request, res: Response) {
    const data = await UserModel.exportData(req.user!.id);
    res
      .set("Content-Disposition", 'attachment; filename="openpotholemap-data.json"')
      .set("Cache-Control", "no-store")
      .json(data);
  },

  async getMyStats(req: Request, res: Response) {
    const stats = await UserModel.getStats(req.user!.id);
    res.json({ message: "Statistics retrieved successfully", data: stats });
  },

  async getUser(req: Request, res: Response) {
    const user = await UserModel.findById(Number(req.params.id));
    if (!user?.isActive) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    const { email: _email, ...publicProfile } = toUserResponse(user);
    res.json({ message: "User retrieved successfully", data: publicProfile });
  },

  async updateUser(req: Request, res: Response) {
    const id = Number(req.params.id);
    if (!canManage(req, id)) {
      res.status(403).json({ message: "Not allowed to update this user" });
      return;
    }

    const updated = await UserModel.update(id, req.body as z.infer<typeof UpdateUserSchema>);
    if (!updated) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ message: "User updated successfully", data: toUserResponse(updated) });
  },

  async deleteUser(req: Request, res: Response) {
    const id = Number(req.params.id);
    if (!canManage(req, id)) {
      res.status(403).json({ message: "Not allowed to delete this user" });
      return;
    }

    if (!(await UserModel.deactivate(id))) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json({ message: "User deleted successfully", data: {} });
  },
};
