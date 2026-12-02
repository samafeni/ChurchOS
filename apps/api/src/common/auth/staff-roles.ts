// Staff roles (admin access) are only honoured on church-issued accounts.
// Admins are given an @rccgcarlisle.org mailbox by the church; a personal
// email can never carry admin rights, even if a role row exists for it.

export const STAFF_ROLES = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'] as const;

export function staffDomain(): string {
  return (process.env.ADMIN_EMAIL_DOMAIN ?? 'rccgcarlisle.org').toLowerCase().replace(/^@/, '');
}

export function isChurchEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${staffDomain()}`);
}

export function effectiveRoles(email: string, roles: string[]): string[] {
  const church = isChurchEmail(email);
  return roles.filter((r) => church || !(STAFF_ROLES as readonly string[]).includes(r));
}
