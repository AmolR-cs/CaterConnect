import type { UserRole } from '@caterconnect/shared';

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
      /** Parsed query string (Express 5 keeps req.query read-only, so validateQuery stores here). */
      validatedQuery?: unknown;
    }
  }
}

export interface SessionUser {
  id: number;
  role: UserRole;
  email: string;
  fullName: string;
}
