import type { Request, Response, NextFunction } from "express";
import { loginUser, registerUser } from "./auth.service";
import { toPublicUser, type PublicUser } from "../../types/user";
import { AppError } from "../../errors/AppError";
import { findById } from "./user.store";
import { createRefreshSession, rotateRefreshToken, signAccessToken, hashRefreshToken, revokeFamily } from "./token.service";
import { setAccessTokenCookie, clearAccessTokenCookie, setRefreshTokenCookie, clearRefreshTokenCookie, REFRESH_TOKEN_COOKIE } from "./cookies";
import { redis } from "../../lib/redis";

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

// Authenticates with the refresh cookie; the access token has usually expired by now
export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const oldToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!oldToken) {
      throw new AppError(401, "Not authenticated");
    }

    const { userId, token: newRefreshToken } = await rotateRefreshToken(oldToken);

    const user = await findById(userId);
    if (!user) {
      throw new AppError(401, "Not authenticated"); // account deleted since the token was issued
    }

    // Sign from the stored user so role and email changes take effect
    const accessToken = await signAccessToken({sub:user.id,email:user.email,role:user.role});
    setAccessTokenCookie(res, accessToken);
    setRefreshTokenCookie(res, newRefreshToken);
    res.status(200).json(toPublicUser(user));
  } catch (err) {
    next(err);
  }
}

export function me(req: Request, res: Response) {
  res.json(req.user);
}

export async function logout(req: Request, res: Response) {
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
  if (refreshToken) {
    const hash = hashRefreshToken(refreshToken);
    const raw = await redis.get(`refresh:${hash}`);
    if (raw) {
      const { familyId } = JSON.parse(raw) as { familyId: string };
      await revokeFamily(familyId);
    }
  }
  clearAccessTokenCookie(res);
  clearRefreshTokenCookie(res);
  res.status(204).send();
}
