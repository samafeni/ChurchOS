import { PrismaClient, QaServiceKind } from '@prisma/client';
import { church } from '@churchos/church-config';

const MIN = 60_000;

/** One part of an order of service, with who takes it. */
export interface OrderPart {
  id?: string;
  section?: string | null;
  label: string;
  minutes: number;
  roleLabel?: string | null;
  leaderName?: string | null;
  leaderPersonId?: string | null;
  leaderTeamId?: string | null;
}

// Night Prayers only for churches that hold them (church-config qa.night).
export const ORDER_KINDS: QaServiceKind[] = ['SUNDAY', 'MIDWEEK', ...(church.qa.night ? (['NIGHT'] as QaServiceKind[]) : []), 'EVENT'];
export const KIND_NAMES: Record<QaServiceKind, string> = { SUNDAY: 'Sunday service', MIDWEEK: 'Midweek (Teams)', EVENT: 'Special events (general)', NIGHT: `${church.qa.night?.name ?? 'Night Prayers'} (online)` };

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) || null : null);

/** Tidies what the editor sent. Returns null if a part has no name or a bad length. */
export function cleanParts(input: unknown): OrderPart[] | null {
  if (!Array.isArray(input)) return null;
  const out: OrderPart[] = [];
  for (const raw of input as Record<string, unknown>[]) {
    const label = text(raw?.label, 120);
    if (!label) continue;
    const minutes = Math.round(Number(raw?.minutes));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 300) return null;
    out.push({
      id: typeof raw.id === 'string' ? raw.id : undefined,
      section: text(raw.section, 80),
      label,
      minutes,
      roleLabel: text(raw.roleLabel, 40),
      leaderName: text(raw.leaderName, 120),
      leaderPersonId: typeof raw.leaderPersonId === 'string' && raw.leaderPersonId ? raw.leaderPersonId : null,
      leaderTeamId: typeof raw.leaderTeamId === 'string' && raw.leaderTeamId ? raw.leaderTeamId : null,
    });
  }
  return out;
}

/** "Leader", or "Led by" for a department, unless the part says otherwise. */
export const roleOf = (p: Pick<OrderPart, 'roleLabel' | 'leaderTeamId'>) => p.roleLabel || (p.leaderTeamId ? 'Led by' : 'Leader');

/** Each part's planned start and end, one after another from the service start. */
export function timed<T extends { minutes: number }>(startsAt: Date, parts: T[]): (T & { startsAt: Date; endsAt: Date })[] {
  let t = startsAt.getTime();
  return parts.map((p) => {
    const s = new Date(t);
    t += p.minutes * MIN;
    return { ...p, startsAt: s, endsAt: new Date(t) };
  });
}

const ukTime = (d: Date) => d.toLocaleTimeString('en-US', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: true });

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/** "Sunday, 5th Jan 2027" in UK time. */
export function orderDate(d: Date) {
  const get = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { timeZone: 'Europe/London', ...o });
  return `${get({ weekday: 'long' })}, ${ordinal(Number(get({ day: 'numeric' })))} ${get({ month: 'short' })} ${get({ year: 'numeric' })}`;
}

export const timeRange = (p: { startsAt: Date; endsAt: Date }) => `${ukTime(p.startsAt)} - ${ukTime(p.endsAt)}`;

/**
 * The order of service as the church posts it in a group chat (*bold* headings).
 * `mine` marks the parts of the person it's going to.
 */
export function orderText(
  o: { church: string; name: string; startsAt: Date; coordinatorName?: string | null; parts: OrderPart[] },
  mine: (p: OrderPart, i: number) => boolean = () => false,
): string {
  const parts = timed(o.startsAt, o.parts);
  const lines = [`*${o.church}*`, '*Order of Service*', `*${o.name}*`, `*Date: ${orderDate(o.startsAt)}*`];
  let section: string | null | undefined;
  parts.forEach((p, i) => {
    if (p.section && p.section !== section) {
      const rest = parts.slice(i);
      const end = rest.findIndex((x, j) => j > 0 && x.section !== p.section);
      const last = end === -1 ? rest[rest.length - 1] : rest[end - 1];
      lines.push('', `*${p.section}*`, `*Time: ${ukTime(p.startsAt)} - ${ukTime(last.endsAt)}*`);
    }
    section = p.section;
    const me = mine(p, i);
    lines.push('', `${me ? '➡️ ' : ''}*${p.label}*${me ? ' (your part)' : ''}`, `Time: ${timeRange(p)} (${p.minutes} minutes)`);
    if (p.leaderName) lines.push(`${roleOf(p)}: ${p.leaderName}`);
  });
  if (parts.length) lines.push('', `Service ends: ${ukTime(parts[parts.length - 1].endsAt)}`);
  if (o.coordinatorName) lines.push('', `*Programme Coordinator: ${o.coordinatorName}*`);
  return lines.join('\n');
}

type Db = Pick<PrismaClient, 'qaSegment' | 'qaProgrammeItem'>;

/** The parts to copy into a service: a named special event's, or the usual order for its kind. */
export async function planFor(prisma: Db, key: { kind: QaServiceKind; templateId: string | null }) {
  return prisma.qaProgrammeItem.findMany({
    where: { active: true, ...(key.templateId ? { templateId: key.templateId } : { kind: key.kind, templateId: null }) },
    orderBy: { sortOrder: 'asc' },
  });
}

/** A service's own order of service, copied from its template the first time it's opened. */
export async function ensureSegments(prisma: Db, service: { id: string; kind: QaServiceKind; orderTemplateId?: string | null }) {
  let segments = await prisma.qaSegment.findMany({ where: { serviceId: service.id }, orderBy: { sortOrder: 'asc' } });
  if (!segments.length) {
    const plan = await planFor(prisma, { kind: service.kind, templateId: service.orderTemplateId ?? null });
    if (plan.length) {
      await prisma.qaSegment.createMany({
        data: plan.map((p, n) => ({
          serviceId: service.id, section: p.section, label: p.label, plannedMinutes: p.minutes,
          roleLabel: p.roleLabel, leaderName: p.leaderName, leaderPersonId: p.leaderPersonId, leaderTeamId: p.leaderTeamId, sortOrder: n,
        })),
      });
      segments = await prisma.qaSegment.findMany({ where: { serviceId: service.id }, orderBy: { sortOrder: 'asc' } });
    }
  }
  return segments;
}
