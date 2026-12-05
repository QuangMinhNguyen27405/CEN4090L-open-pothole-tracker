import { z } from "zod";

export const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt ignores everything after 72 bytes, so a longer password would silently match its own prefix.
export const NewPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password is too long");

export const HttpsUrl = z.url({ protocol: /^https$/ }).max(2048);
