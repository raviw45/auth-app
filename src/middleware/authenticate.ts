import type { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError";
import { verifyAccessToken } from "../modules/auth/token.service";
import { ACCESS_TOKEN_COOKIE } from "../modules/auth/cookies";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE];
    if (!token) {
      throw new AppError(401, "Not authenticated");
    }

    const payload = await verifyAccessToken(token);
    req.user = { sub: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    // One generic message for every failure reason — missing cookie, expired,
    // tampered signature, wrong issuer/audience all look identical from outside.
    next(new AppError(401, "Not authenticated"));
  }
}
