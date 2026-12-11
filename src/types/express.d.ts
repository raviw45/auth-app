import type { Role } from "./user";
import type { Organization } from "./org";

declare global {
  namespace Express {
    interface Request {
      user?: { sub: string; email: string; role: Role };
      tenant?: Organization | null; // NEW
    }
  }
}
export {};
