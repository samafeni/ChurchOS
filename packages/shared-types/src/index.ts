// Hand-kept mirror of the enums/shapes in apps/api/prisma/schema.prisma and
// docs/api/openapi.yaml. Deliberately not importing @prisma/client here —
// the web app has no business depending on the Prisma runtime.

export type Gender = 'MALE' | 'FEMALE' | 'NOT_SPECIFIED';

export type PersonStatus = 'VISITOR' | 'FIRST_TIMER' | 'MEMBER' | 'WORKER' | 'MINISTER' | 'LEADER';

export type LifecycleStage =
  | 'VISITOR'
  | 'FIRST_TIMER'
  | 'MEMBER'
  | 'FOUNDATION_CLASS'
  | 'WORKERS_IN_TRAINING'
  | 'WORKER'
  | 'MINISTERS_IN_TRAINING'
  | 'MINISTER'
  | 'LEADER';

export type PastoralStatus = 'ENGAGED' | 'NEW' | 'NEEDS_ATTENTION' | 'AT_RISK';

// HOD is intentionally absent — it's team-scoped via TeamMembership.isHod,
// not a global role. See docs/architecture ADR discussion.
export type RoleName = 'SUPER_ADMIN' | 'MINISTER_IN_CHARGE' | 'ADMIN' | 'FINANCE_ADMIN' | 'WORKER' | 'MEMBER';

export interface PersonSummary {
  id: string;
  memberNumber: string | null;
  firstName: string;
  lastName: string;
  email: string;
  status: PersonStatus;
  pastoralStatus: PastoralStatus;
  photoUrl: string | null;
}
