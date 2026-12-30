import { church as churchConfig } from '@churchos/church-config';
// Admin roles can go on anyone's account (personal email is fine), given by
// a Super Admin. Super Admin itself is only honoured on a church-issued
// account (church-config staffEmailDomain), even if a role row exists for a
// personal email.

export const STAFF_ROLES = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'] as const;

type LeaderRole = 'ADMIN' | 'MINISTER_IN_CHARGE' | 'SUPER_ADMIN';
const LEADERS: LeaderRole[] = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'];
/** Who handles pastoral care (assistant inbox, prayer, appointments, testimonies, feedback). */
export const PASTORAL_ROLES: LeaderRole[] = churchConfig.superAdminsOnly?.pastoralCare ? ['SUPER_ADMIN'] : LEADERS;
/** Who sees reports (people growth, attendance, activity, pastoral...). Giving keeps its own rule. */
export const REPORT_ROLES: LeaderRole[] = churchConfig.superAdminsOnly?.reports ? ['SUPER_ADMIN'] : LEADERS;

export function staffDomain(): string {
  return (process.env.ADMIN_EMAIL_DOMAIN ?? churchConfig.staffEmailDomain).toLowerCase().replace(/^@/, '');
}

export function isChurchEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${staffDomain()}`);
}

export const CHURCH_ONLY_ROLES = ['SUPER_ADMIN'] as const;

export function effectiveRoles(email: string, roles: string[]): string[] {
  const church = isChurchEmail(email);
  return roles.filter((r) => church || !(CHURCH_ONLY_ROLES as readonly string[]).includes(r));
}
