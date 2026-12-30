import { QaServiceKind } from '@prisma/client';
import { church } from '@churchos/church-config';
import { londonDate, londonToUtc } from '../../common/time/london';

const MIN = 60_000;

// Regular services the checks run for (UK time), from the church config.
export const SUNDAY_SERVICE = { name: church.qa.sunday.name, time: church.qa.sunday.time, minutes: church.qa.sunday.minutes };
export const MIDWEEK_SERVICE = { name: church.qa.midweek.name, time: church.qa.midweek.time, minutes: church.qa.midweek.minutes };
const MIDWEEK_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(church.qa.midweek.weekday);
// A daily online prayer meeting, for churches that hold one (Limelight's Night Prayers).
export const NIGHT_SERVICE = church.qa.night ? { name: church.qa.night.name, time: church.qa.night.time, minutes: church.qa.night.minutes } : null;
/** Online-only gatherings: no door check-in and no department checks. */
export const ONLINE_KINDS: readonly QaServiceKind[] = [QaServiceKind.MIDWEEK, QaServiceKind.NIGHT];
export const isOnlineKind = (kind: QaServiceKind | string): boolean => (ONLINE_KINDS as readonly string[]).includes(kind);

export interface ServiceSlot {
  kind: QaServiceKind;
  name: string;
  startsAt: Date;
  endsAt: Date;
  eventId?: string;
}

export interface SlotEvent {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Sunday and midweek services from `fromDays` to `toDays` days around now,
 * plus published events in that window. An event that starts within 45
 * minutes of a regular service is the same gathering, so it isn't repeated.
 */
export function serviceSlots(now: Date, events: SlotEvent[], fromDays = -1, toDays = 8): ServiceSlot[] {
  const today = londonDate(now).date;
  const slots: ServiceSlot[] = [];
  for (let i = fromDays; i <= toDays; i++) {
    const date = addDays(today, i);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const regular = weekday === 0 ? { kind: QaServiceKind.SUNDAY, ...SUNDAY_SERVICE } : weekday === MIDWEEK_DAY ? { kind: QaServiceKind.MIDWEEK, ...MIDWEEK_SERVICE } : null;
    if (regular) {
      const startsAt = londonToUtc(date, regular.time);
      slots.push({ kind: regular.kind, name: regular.name, startsAt, endsAt: new Date(startsAt.getTime() + regular.minutes * MIN) });
    }
    if (NIGHT_SERVICE) {
      const startsAt = londonToUtc(date, NIGHT_SERVICE.time);
      slots.push({ kind: QaServiceKind.NIGHT, name: NIGHT_SERVICE.name, startsAt, endsAt: new Date(startsAt.getTime() + NIGHT_SERVICE.minutes * MIN) });
    }
  }
  const lo = londonToUtc(addDays(today, fromDays), '00:00').getTime();
  const hi = londonToUtc(addDays(today, toDays + 1), '00:00').getTime();
  for (const e of events) {
    const t = e.startsAt.getTime();
    if (t < lo || t >= hi) continue;
    // A special event at Night Prayers time replaces Night Prayers that night (below), so only Sunday and midweek merge it.
    if (slots.some((s) => s.kind !== QaServiceKind.EVENT && s.kind !== QaServiceKind.NIGHT && Math.abs(s.startsAt.getTime() - t) < 45 * MIN)) continue;
    const endsAt = e.endsAt > e.startsAt ? e.endsAt : new Date(t + 120 * MIN);
    slots.push({ kind: QaServiceKind.EVENT, name: e.title, startsAt: e.startsAt, endsAt, eventId: e.id });
  }
  const specials = slots.filter((s) => s.kind === QaServiceKind.EVENT);
  return slots
    .filter((s) => s.kind !== QaServiceKind.NIGHT || !specials.some((e) => Math.abs(e.startsAt.getTime() - s.startsAt.getTime()) < 45 * MIN))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

export interface ChecklistTiming {
  anchor?: 'START' | 'END';
  opensMinutesBefore: number;
  dueMinutesBefore: number;
  repeatEveryMinutes: number | null;
}

export interface Round {
  round: number;
  opensAt: Date;
  dueAt: Date;
}

/**
 * When a checklist is done for a service. Round 0 opens `opensMinutesBefore`
 * the anchor (the start, or for after-service lists the end) and is due
 * `dueMinutesBefore` it (negative = after it). With a repeat interval, round
 * n is the same window moved n intervals on, for as long as the service is
 * still running (start-anchored lists only).
 */
export function checklistRounds(c: ChecklistTiming, service: { startsAt: Date; endsAt: Date }): Round[] {
  const anchor = (c.anchor === 'END' ? service.endsAt : service.startsAt).getTime();
  const rounds: Round[] = [{ round: 0, opensAt: new Date(anchor - c.opensMinutesBefore * MIN), dueAt: new Date(anchor - c.dueMinutesBefore * MIN) }];
  const every = c.anchor === 'END' ? 0 : c.repeatEveryMinutes ?? 0;
  if (every >= 10) {
    for (let n = 1; n < 50; n++) {
      const opensAt = new Date(rounds[0].opensAt.getTime() + n * every * MIN);
      if (opensAt >= service.endsAt) break;
      rounds.push({ round: n, opensAt, dueAt: new Date(rounds[0].dueAt.getTime() + n * every * MIN) });
    }
  }
  return rounds;
}

export type RoundState = 'upcoming' | 'open' | 'overdue' | 'done' | 'late' | 'verified';

export function roundState(r: Round, run: { submittedAt: Date; verifiedAt: Date | null } | null | undefined, now: Date): RoundState {
  if (run) {
    if (run.verifiedAt) return 'verified';
    return run.submittedAt <= r.dueAt ? 'done' : 'late';
  }
  if (now < r.opensAt) return 'upcoming';
  return now <= r.dueAt ? 'open' : 'overdue';
}

/**
 * Whether a worker arrived on time: by the call time of their departments
 * (the earliest, if they serve in more than one).
 */
export function arrivalOnTime(arrivedAt: Date, serviceStart: Date, callMinutes: number[]): { onTime: boolean; callAt: Date | null } {
  if (!callMinutes.length) return { onTime: arrivedAt <= serviceStart, callAt: null };
  const callAt = new Date(serviceStart.getTime() - Math.max(...callMinutes) * MIN);
  return { onTime: arrivedAt <= callAt, callAt };
}
