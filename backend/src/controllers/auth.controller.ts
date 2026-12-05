import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { getFirebaseAuth } from "../config/firebase.ts";
import {
  ACCESS_TOKEN_COOKIE,
  accessTokenCookieOptions,
  getUserFromRequest,
  signAccessToken,
} from "../middleware/auth.middleware.ts";
import { UserModel, type User } from "../models/user.model.ts";
import { Email, NewPassword } from "../validation/account.ts";
import { toUserResponse } from "./user.controller.ts";

// Bump when the Terms of Use or Privacy Policy change materially, so acceptance can be traced to a version.
export const TERMS_VERSION = "2026-12-04";

export const SignupSchema = z.object({
  email: Email,
  username: z.string().trim().min(2).max(100),
  password: NewPassword,
  acceptedTerms: z.literal(true, { error: "You must accept the Terms of Use and Privacy Policy" }),
});

export const LoginSchema = z.object({
  email: Email,
  password: z.string().min(1).max(200),
});

// Comparing against a real hash when no account matches keeps response times from revealing which emails exist.
const UNKNOWN_ACCOUNT_HASH = bcrypt.hashSync("unknown-account-placeholder", 10);

export const GoogleLoginSchema = z.object({
  token: z.string(),
});

const UNIQUE_VIOLATION = "23505";

const sendLoggedIn = (res: Response, user: User, message: string) => {
  res
    .cookie(ACCESS_TOKEN_COOKIE, signAccessToken(user.id, user.tokenVersion), accessTokenCookieOptions)
    .json({ message, data: toUserResponse(user) });
};

export const AuthController = {
  async signup(req: Request, res: Response) {
    const { email, username, password } = req.body as z.infer<typeof SignupSchema>;

    if (await UserModel.findByEmail(email)) {
      res.status(409).json({ message: "Email already exists" });
      return;
    }

    try {
      const user = await UserModel.create({
        email,
        username,
        passwordHash: await bcrypt.hash(password, 10),
        termsVersion: TERMS_VERSION,
      });
      res.status(201).json({ message: "User created successfully", data: toUserResponse(user) });
    } catch (err) {
      if ((err as { code?: string }).code === UNIQUE_VIOLATION) {
        res.status(409).json({ message: "Email already exists" });
        return;
      }
      throw err;
    }
  },

  async login(req: Request, res: Response) {
    const { email, password } = req.body as z.infer<typeof LoginSchema>;

    const user = await UserModel.findByEmail(email);
    if (!user || !user.isActive) {
      await bcrypt.compare(password, UNKNOWN_ACCOUNT_HASH);
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }
    if (!user.passwordHash) {
      res.status(401).json({ message: "Please login with Google" });
      return;
    }
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    sendLoggedIn(res, user, "Login successful");
  },

  async googleLogin(req: Request, res: Response) {
    const { token } = req.body as z.infer<typeof GoogleLoginSchema>;
    if (!process.env.FIREBASE_APPLICATION_CREDENTIALS) {
      res.status(503).json({ message: "Google login is not configured" });
      return;
    }
    const firebaseAuth = getFirebaseAuth();

    let decoded;
    try {
      decoded = await firebaseAuth.verifyIdToken(token);
    } catch {
      res.status(401).json({ message: "Invalid Firebase ID token" });
      return;
    }

    const { uid, picture, name } = decoded;
    const email = decoded.email?.toLowerCase();
    if (!email) {
      res.status(401).json({ message: "Email not found in Firebase token" });
      return;
    }
    // Firebase can issue tokens for unverified addresses, which would let anyone claim another person's email.
    if (decoded.email_verified !== true) {
      res.status(401).json({ message: "Google has not verified this email address" });
      return;
    }

    let user: User | null = await UserModel.findByEmail(email);
    if (!user) {
      user = await UserModel.create({
        email,
        username: name ?? email.split("@")[0]!,
        firebaseUid: uid,
        avatarUrl: picture ?? null,
        // The Google button states that continuing accepts the Terms and Privacy Policy.
        termsVersion: TERMS_VERSION,
      });
    } else if (!user.firebaseUid) {
      res.status(401).json({ message: "Please login with email and password" });
      return;
    } else if (user.firebaseUid !== uid) {
      res.status(401).json({ message: "This email is linked to a different Google account" });
      return;
    } else if (!user.isActive) {
      res.status(401).json({ message: "Account is deactivated" });
      return;
    }

    sendLoggedIn(res, user, "Google login successful");
  },

  async logout(_req: Request, res: Response) {
    res
      .clearCookie(ACCESS_TOKEN_COOKIE, accessTokenCookieOptions)
      .json({ message: "Logout successful", data: {} });
  },

  async me(req: Request, res: Response) {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }
    res.json({ message: "User retrieved successfully", user: toUserResponse(user) });
  },
};
