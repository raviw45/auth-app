import type { Role } from "./user";

declare global {
  namespace Express {
    interface Request {
      user?: { sub: string; email: string; role: Role };
    }
  }
}
export {};
