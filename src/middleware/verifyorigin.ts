import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "../errors/AppError";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function originFromReferer(referer: string | undefined): string | undefined {
    if (!referer) return undefined;
    try {
        return new URL(referer).origin;
    } catch {
        return undefined;
    }
}

export function verifyOrigin(req: Request, _res: Response, next: NextFunction) {
    if (SAFE_METHODS.has(req.method)) {
        return next(); // CSRF only matters for state-changing requests
    }

    const origin = req.headers.origin ?? originFromReferer(req.headers.referer);

    // A real same-origin browser request always sends Origin or Referer.
    // Missing both, or either one pointing elsewhere, is rejected the same way.
    if (!origin || origin !== env.CLIENT_ORIGIN) {
        return next(new AppError(403, "Invalid origin"));
    }

    next();
}
