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
  familyRole?: FamilyRole | null;
}

export type FamilyRole = 'HEAD' | 'SPOUSE' | 'DEPENDENT';

export interface FamilyChild {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  email: string | null;
  phone: string | null;
}

export interface Family {
  id: string;
  householdName: string;
  primaryContactId: string | null;
  members: PersonSummary[];
  children: FamilyChild[];
  giftCode?: string | null;
  gaps?: string[];
  expectedSize?: number | null;
  giftCollectedAt?: string | null;
}

export type EventType =
  | 'SUNDAY'
  | 'CONVENTION'
  | 'OUTREACH'
  | 'PRAYER_NIGHT'
  | 'TONGUES_AND_DECLARATION'
  | 'BIBLE_STUDY'
  | 'MIDWEEK'
  | 'OTHER';

export type EventFormat = 'IN_PERSON' | 'ONLINE' | 'HYBRID';

export interface EventSummary {
  id: string;
  title: string;
  type: EventType;
  format: EventFormat;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  onlineJoinLink: string | null;
  thumbnailUrl: string | null;
}

export interface SermonSummary {
  id: string;
  title: string;
  bunnyVideoId: string;
  topic: string | null;
  publishedAt: string | null;
}

export interface SermonLiveStatus {
  isLive: boolean;
  youtubeVideoId: string | null;
  latestVodSermonId: string | null;
}

export type TestimonyType = 'WRITTEN' | 'VIDEO';

export interface Testimony {
  id: string;
  type: TestimonyType;
  content: string | null;
  videoUrl: string | null;
  isAnonymous: boolean;
  // Never the real name when isAnonymous — the API resolves this server-side
  // so the frontend can't accidentally leak identity by reading the wrong field.
  displayName: string;
}
