import { Router } from "express";
import {
  AuthController,
  GoogleLoginSchema,
  LoginSchema,
  SignupSchema,
} from "../controllers/auth.controller.ts";
import { googleLoginLimit, loginLimit, signupLimit } from "../middleware/rate-limit.middleware.ts";
import { validate } from "../middleware/validate.middleware.ts";

export const authRouter = Router();

authRouter.post("/signup", validate({ body: SignupSchema }), signupLimit, AuthController.signup);
authRouter.post("/login", validate({ body: LoginSchema }), loginLimit, AuthController.login);
authRouter.post("/google", validate({ body: GoogleLoginSchema }), googleLoginLimit, AuthController.googleLogin);
authRouter.post("/logout", AuthController.logout);
authRouter.get("/me", AuthController.me);
