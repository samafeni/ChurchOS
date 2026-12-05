import { LifecycleStage, PastoralStatus, PersonStatus } from '@prisma/client';

const RANK: LifecycleStage[] = ['VISITOR', 'FIRST_TIMER', 'MEMBER', 'FOUNDATION_CLASS', 'WORKERS_IN_TRAINING', 'WORKER', 'MINISTERS_IN_TRAINING', 'MINISTER', 'LEADER'];
// Someone who has been coming for more than three months isn't new.
const SETTLED_DAYS = 90;

/** "2023-06" → 1 June 2023 (UTC). Null if not a sensible past month. */
export function parseJoinedMonth(ym: string | null | undefined, now = new Date()): Date | null {
  const m = /^(\d{4})-(\d{2})$/.exec(ym ?? '');
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  if (Number(m[2]) < 1 || Number(m[2]) > 12 || d.getTime() > now.getTime() || Number(m[1]) < 1950) return null;
  return d;
}

// What changes when someone tells us they joined in a given month: the date
// itself, and for anyone who has been coming a while, they are recorded as
// a member rather than a newcomer.
export function joinedChurchData(
  joined: Date,
  current: { status: PersonStatus; lifecycleStage: LifecycleStage; pastoralStatus: PastoralStatus },
  now = new Date(),
) {
  const data: { joinedChurchAt: Date; status?: PersonStatus; lifecycleStage?: LifecycleStage; pastoralStatus?: PastoralStatus } = { joinedChurchAt: joined };
  if ((now.getTime() - joined.getTime()) / 86_400_000 > SETTLED_DAYS) {
    if (current.status === 'VISITOR' || current.status === 'FIRST_TIMER') data.status = 'MEMBER';
    if (RANK.indexOf(current.lifecycleStage) < RANK.indexOf('MEMBER')) data.lifecycleStage = 'MEMBER';
    if (current.pastoralStatus === 'NEW') data.pastoralStatus = 'ENGAGED';
  }
  return data;
}
