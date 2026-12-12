import type { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError";
import { verifyAccessToken } from "../modules/auth/token.service";
import { ACCESS_TOKEN_COOKIE } from "../modules/auth/cookies";
import { logger } from "../lib/logger";
import { getSessionVersion } from "../modules/auth/session.service";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE];
    if (!token) {
      throw new AppError(401, "Not authenticated");
    }

    const payload = await verifyAccessToken(token);
    if (!req.tenant || payload.org !== req.tenant.id) {
        logger.warn({ sub: payload.sub, tokenOrg: payload.org, hostOrg: req.tenant?.id ?? null }, "token/host org mismatch");
        throw new AppError(401, "Not authenticated");
    }
    if(payload.sv !== await getSessionVersion(payload.sub)){
        throw new AppError(401,"Not authenticated!");
    }
    req.user = { sub: payload.sub, email: payload.email, role: payload.role, org: payload.org, orgRole: payload.orgRole };
    next();
  } catch {
    // One generic message for every failure reason — missing cookie, expired,
    // tampered signature, wrong issuer/audience all look identical from outside.
    next(new AppError(401, "Not authenticated"));
  }
}
