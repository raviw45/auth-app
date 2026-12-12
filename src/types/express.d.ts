import type { Role } from "./user";
import type { Organization, OrgRole } from "./org";

declare global {
  namespace Express {
    interface Request {
      user?: { sub: string; email: string; role: Role; org: string; orgRole: OrgRole };
      tenant?: Organization | null; // NEW
    }
  }
}
export {};
