import { RoleName } from '@prisma/client';

// The full role/team lookup always happens fresh in guards that need it
// (see RolesGuard) — this payload only carries what's cheap and safe to
// trust for the lifetime of a short-lived access token.
export interface JwtPayload {
  sub: string; // Person.id
  email: string;
  roles: RoleName[];
}

// Issued by /auth/login when twoFactorEnabled is true, in place of a real
// access token. Only valid against POST /auth/2fa/verify.
export interface PendingTwoFactorPayload {
  sub: string;
  purpose: '2fa-pending';
}

export interface PasswordResetPayload {
  sub: string;
  purpose: 'password-reset';
}
