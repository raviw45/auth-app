import type { Request, Response, NextFunction } from "express";
import { loginUser, registerUser } from "./auth.service";
import { signAccessToken } from "./token.service";
import { setAccessTokenCookie, clearAccessTokenCookie } from "./cookies";

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, name } = req.body;
    const user = await registerUser(email, password, name);
    const token = await signAccessToken({sub:user.id,email:user.email,role:user.role});
    setAccessTokenCookie(res, token);
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body;
    const user = await loginUser(email, password);
    const token = await signAccessToken({sub:user.id,email:user.email,role:user.role});
    setAccessTokenCookie(res, token);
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
