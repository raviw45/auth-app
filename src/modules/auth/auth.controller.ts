import type { Request, Response, NextFunction } from "express";
import { loginUser, registerUser } from "./auth.service";
import type { PublicUser } from "../../types/user";
import { createRefreshSession, signAccessToken } from "./token.service";
import { setAccessTokenCookie, clearAccessTokenCookie, setRefreshTokenCookie } from "./cookies";

// Both tokens are created before either cookie is set, so a failure sets neither
async function startSession(res: Response, user: PublicUser) {
  const accessToken = await signAccessToken({sub:user.id,email:user.email,role:user.role});
  const { token: refreshToken } = await createRefreshSession(user.id);
  setAccessTokenCookie(res, accessToken);
  setRefreshTokenCookie(res, refreshToken);
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, name } = req.body;
    const user = await registerUser(email, password, name);
    await startSession(res, user);
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body;
    const user = await loginUser(email, password);
    await startSession(res, user);
    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
}

export function me(req: Request, res: Response) {
  res.json(req.user);
}

export function logout(_req: Request, res: Response) {
  clearAccessTokenCookie(res);
  res.status(204).send();
}
