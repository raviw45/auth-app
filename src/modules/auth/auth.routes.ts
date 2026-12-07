import { Router } from "express";
import { validate } from "../../middleware/validate";
import { authenticate } from "../../middleware/authenticate";
import { registerSchema, loginSchema } from "./auth.schema";
import { register, login, me, logout, refresh } from "./auth.controller";

export const authRouter = Router();

authRouter.post("/register", validate(registerSchema), register);
authRouter.post("/login", validate(loginSchema), login);
authRouter.post("/refresh", refresh); // no authenticate: uses the refresh cookie
authRouter.get("/me", authenticate, me);
authRouter.post("/logout", logout);
