import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

function startOfMonth(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

// People who haven't been deleted (anonymised).
export function ageOn(dob: Date, now: Date): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/**
 * Dashboard: Men, Women and Children (under 13), counting member accounts
 * and household children. 13 and over are counted as men or women by
 * gender; anyone with no age given counts as an adult.
 */
export function splitAgeGroups(
  people: { gender: string; dateOfBirth: Date | null }[],
  kids: { gender?: string; dateOfBirth: Date | null }[],
  now: Date,
) {
  // Separate groups, each person counted once: children under 13, teens
  // 13-17, youths 18-25, then men and women (26+, or no date of birth).
  const g = { men: 0, women: 0, youths: 0, teens: 0, children: 0, notSpecified: 0 };
  const add = (gender: string | undefined, dob: Date | null) => {
    const age = dob ? ageOn(dob, now) : null;
    if (age !== null && age < 13) g.children++;
    else if (age !== null && age < 18) g.teens++;
    else if (age !== null && age <= 25) g.youths++;
    else if (gender === 'MALE') g.men++;
    else if (gender === 'FEMALE') g.women++;
    else g.notSpecified++;
  };
  for (const p of people) add(p.gender, p.dateOfBirth);
  for (const k of kids) add(k.gender, k.dateOfBirth);
  return g;
}

/**
 * Singles: adults (18+) recorded as Single, split by gender. A member with
 * no date of birth counts as an adult; a household child with none doesn't.
 * Singles overlap the age groups above (a single 24-year-old is also a youth).
 */
export function countSingles(
  people: { gender: string; dateOfBirth: Date | null; maritalStatus?: string | null }[],
  kids: { gender?: string; dateOfBirth: Date | null; maritalStatus?: string | null }[],
  now: Date,
) {
  const s = { total: 0, male: 0, female: 0 };
  const add = (gender: string | undefined, dob: Date | null, marital: string | null | undefined, unknownAgeIsAdult: boolean) => {
    if (marital !== 'SINGLE') return;
    const age = dob ? ageOn(dob, now) : null;
    if (age === null ? !unknownAgeIsAdult : age < 18) return;
    s.total++;
    if (gender === 'MALE') s.male++;
    else if (gender === 'FEMALE') s.female++;
  };
  for (const p of people) add(p.gender, p.dateOfBirth, p.maritalStatus, true);
  for (const k of kids) add(k.gender, k.dateOfBirth, k.maritalStatus, false);
  return s;
}

const LIVE = { NOT: { email: { endsWith: '@deleted.invalid' } } };
// Gifts that count: confirmed by finance and not rejected.
const COUNTED = { confirmedAt: { not: null }, rejectedAt: null };

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // Attendance: weekly totals (all services on a day added together),
  // recent averages, monthly averages and the make-up of the congregation.
  async attendance() {
    const records = await this.prisma.attendanceRecord.findMany({ orderBy: [{ date: 'asc' }, { service: 'asc' }] });
    const byDay = new Map<string, { date: string; total: number; men: number; women: number; teens: number; children: number; unidentified: number; newComers: number; newConverts: number; services: { service: string; total: number }[] }>();
    for (const r of records) {
      const key = r.date.toISOString().slice(0, 10);
      const d = byDay.get(key) ?? { date: key, total: 0, men: 0, women: 0, teens: 0, children: 0, unidentified: 0, newComers: 0, newConverts: 0, services: [] };
      d.total += r.total;
      d.men += r.men;
      d.women += r.women;
      d.teens += r.teens;
      d.children += r.children;
      d.unidentified += r.unidentified;
      d.newComers += r.newComers ?? 0;
      d.newConverts += r.newConverts ?? 0;
      d.services.push({ service: r.service, total: r.total });
      byDay.set(key, d);
    }
    const days = [...byDay.values()];
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
    const last = (n: number) => days.slice(-n);
    const recent = last(12);
    const months = new Map<string, number[]>();
    for (const d of days) months.set(d.date.slice(0, 7), [...(months.get(d.date.slice(0, 7)) ?? []), d.total]);
    const highest = days.reduce<(typeof days)[number] | null>((best, d) => (!best || d.total > best.total ? d : best), null);
    return {
      meetings: records.length,
      latest: days.at(-1) ?? null,
      average4: avg(last(4).map((d) => d.total)),
      average12: avg(recent.map((d) => d.total)),
      highest: highest ? { date: highest.date, total: highest.total } : null,
      makeUp12: {
        men: avg(recent.map((d) => d.men)),
        women: avg(recent.map((d) => d.women)),
        teens: avg(recent.map((d) => d.teens)),
        children: avg(recent.map((d) => d.children)),
        unidentified: avg(recent.map((d) => d.unidentified)),
      },
      newComers12: recent.reduce((a, d) => a + d.newComers, 0),
      newConverts12: recent.reduce((a, d) => a + d.newConverts, 0),
      weeks: last(26),
      monthly: [...months.entries()].map(([month, totals]) => ({ month, meetings: totals.length, average: avg(totals), highest: Math.max(...totals) })).reverse(),
    };
  }

  async peopleGrowth() {
    const [total, byStatus, byLifecycleStage, byPastoralStatus, newLast30Days] = await Promise.all([
      this.prisma.person.count({ where: LIVE }),
      this.prisma.person.groupBy({ by: ['status'], where: LIVE, _count: true }),
      this.prisma.person.groupBy({ by: ['lifecycleStage'], where: LIVE, _count: true }),
      this.prisma.person.groupBy({ by: ['pastoralStatus'], where: LIVE, _count: true }),
      // New = started attending in the last 30 days (the month they told us),
      // or, if they didn't say, signed up in the last 30 days.
      this.prisma.person.count({
        where: { ...LIVE, OR: [{ joinedChurchAt: { gte: daysAgo(30) } }, { joinedChurchAt: null, createdAt: { gte: daysAgo(30) } }] },
      }),
    ]);

    return { total, byStatus, byLifecycleStage, byPastoralStatus, newLast30Days, groups: await this.ageGroups() };
  }

  // Dashboard split the pastors asked for: Male and Female adults, Teens
  // (13–17) and Children (under 13). Adults are member accounts; children
  // are the household children. Age comes from date of birth; an adult
  // account under 18 counts as a teen, a child with no age counts as a child.
  async ageGroups(now = new Date()) {
    const [people, kids] = await Promise.all([
      this.prisma.person.findMany({ where: LIVE, select: { gender: true, dateOfBirth: true, maritalStatus: true } }),
      this.prisma.familyChild.findMany({ select: { gender: true, dateOfBirth: true, maritalStatus: true } }),
    ]);
    const families = await this.prisma.family.count();
    return { ...splitAgeGroups(people, kids, now), families, singles: countSingles(people, kids, now) };
  }

  async training() {
    const [totalEnrollments, completedEnrollments, abandoned, byCourse] = await Promise.all([
      this.prisma.enrollment.count(),
      this.prisma.enrollment.count({ where: { completedAt: { not: null } } }),
      this.prisma.enrollment.count({ where: { completedAt: null, lastActivityAt: { lt: daysAgo(14) } } }),
      this.prisma.trainingCourse.findMany({
        select: { id: true, name: true, _count: { select: { enrollments: true } } },
      }),
    ]);

    return {
      totalEnrollments,
      completedEnrollments,
      completionRate: totalEnrollments ? completedEnrollments / totalEnrollments : 0,
      abandoned,
      byCourse: byCourse.map((c) => ({ id: c.id, name: c.name, enrolled: c._count.enrollments })),
    };
  }

  async giving() {
    const [totalThisMonth, byCategory, bySource, giftAidEligibleCount, declarationCount] = await Promise.all([
      // By the date the gift was made (not when it was imported from Xero),
      // and only gifts finance has confirmed.
      this.prisma.donation.aggregate({
        _sum: { amount: true },
        where: { ...COUNTED, OR: [{ giftDate: { gte: startOfMonth() } }, { giftDate: null, createdAt: { gte: startOfMonth() } }] },
      }),
      this.prisma.donation.groupBy({ by: ['category'], where: COUNTED, _sum: { amount: true } }),
      this.prisma.donation.groupBy({ by: ['source'], where: COUNTED, _sum: { amount: true } }),
      this.prisma.person.count({ where: { giftAidEligible: true } }),
      this.prisma.giftAidDeclaration.count(),
    ]);

    return {
      totalThisMonth: Number(totalThisMonth._sum.amount ?? 0),
      byCategory: byCategory.map((c) => ({ category: c.category, total: Number(c._sum.amount ?? 0) })),
      bySource: bySource.map((s) => ({ source: s.source, total: Number(s._sum.amount ?? 0) })),
      giftAidEligibleCount,
      declarationCount,
    };
  }

  // No login-timestamp field exists on Person yet, so "portal activity" is
  // approximated via sermon-watch and broadcast engagement — the two things
  // we can actually measure today. A real activity metric would need a
  // lastLoginAt column (a schema change, not built here).
  async engagement() {
    const [activeSermonWatchers, totalBroadcasts, recipientStats] = await Promise.all([
      this.prisma.sermonProgress.groupBy({ by: ['personId'] }).then((rows) => rows.length),
      this.prisma.communicationBroadcast.count(),
      this.prisma.communicationBroadcastRecipient.groupBy({ by: ['status'], _count: true }),
    ]);

    return { activeSermonWatchers, totalBroadcasts, recipientStats };
  }

  // Who has gone quiet (church decision 03/12/2026: a list for the pastors
  // to follow up personally; nothing is sent automatically). Last sign-in
  // comes from the sign-in history; last activity also counts prayer
  // requests, appointments, event bookings, testimonies and sermon watching.
  async activity(now = new Date()) {
    const people = await this.prisma.person.findMany({
      where: { NOT: { email: { endsWith: '@deleted.invalid' } } },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, status: true, createdAt: true },
    });
    const latest = new Map<string, { signIn?: Date; activity?: Date }>();
    const bump = (id: string | null, at: Date | null | undefined, kind: 'signIn' | 'activity') => {
      if (!id || !at) return;
      const row = latest.get(id) ?? {};
      if (!row[kind] || row[kind]! < at) row[kind] = at;
      if (kind === 'signIn' && (!row.activity || row.activity < at)) row.activity = at;
      latest.set(id, row);
    };

    const [logins, prayers, appts, rsvps, testimonies, watching] = await Promise.all([
      this.prisma.loginHistory.groupBy({ by: ['personId'], where: { successful: true }, _max: { createdAt: true } }),
      this.prisma.prayerRequest.groupBy({ by: ['personId'], _max: { createdAt: true } }),
      this.prisma.appointment.groupBy({ by: ['personId'], _max: { createdAt: true } }),
      this.prisma.eventRsvp.groupBy({ by: ['personId'], _max: { createdAt: true } }),
      this.prisma.testimony.groupBy({ by: ['personId'], _max: { createdAt: true } }),
      this.prisma.sermonProgress.groupBy({ by: ['personId'], _max: { updatedAt: true } }),
    ]);
    logins.forEach((r) => bump(r.personId, r._max.createdAt, 'signIn'));
    [prayers, appts, rsvps, testimonies].forEach((rows) => rows.forEach((r) => bump(r.personId, r._max.createdAt, 'activity')));
    watching.forEach((r) => bump(r.personId, r._max.updatedAt, 'activity'));

    const day = 86_400_000;
    const rows = people.map((p) => {
      const l = latest.get(p.id) ?? {};
      const last = l.activity ?? null;
      const daysQuiet = last ? Math.floor((now.getTime() - last.getTime()) / day) : null;
      const group = daysQuiet === null ? 'never' : daysQuiet <= 30 ? 'active' : daysQuiet <= 90 ? 'quiet' : 'away';
      return { ...p, lastSignIn: l.signIn ?? null, lastActivity: last, daysQuiet, group };
    });
    rows.sort((a, b) => (b.daysQuiet ?? Infinity) - (a.daysQuiet ?? Infinity));
    const count = (g: string) => rows.filter((r) => r.group === g).length;
    return { counts: { active: count('active'), quiet: count('quiet'), away: count('away'), never: count('never') }, people: rows };
  }

  async events() {
    const [total, byType, totalRsvps, byRsvpStatus] = await Promise.all([
      this.prisma.event.count(),
      this.prisma.event.groupBy({ by: ['type'], _count: true }),
      this.prisma.eventRsvp.count(),
      this.prisma.eventRsvp.groupBy({ by: ['status'], _count: true }),
    ]);

    return { total, byType, totalRsvps, byRsvpStatus };
  }

  async referrals() {
    const [totalReferred, topReferrers] = await Promise.all([
      this.prisma.person.count({ where: { referredByPersonId: { not: null } } }),
      this.prisma.person.findMany({
        where: { referredPeople: { some: {} } },
        select: { id: true, firstName: true, lastName: true, _count: { select: { referredPeople: true } } },
        orderBy: { referredPeople: { _count: 'desc' } },
        take: 10,
      }),
    ]);

    return {
      totalReferred,
      topReferrers: topReferrers.map((r) => ({
        person: { id: r.id, firstName: r.firstName, lastName: r.lastName },
        count: r._count.referredPeople,
      })),
    };
  }

  async pastoral() {
    const [prayerByStatus, testimonyByStatus, feedbackByStatus, atRiskCount] = await Promise.all([
      this.prisma.prayerRequest.groupBy({ by: ['status'], _count: true }),
      this.prisma.testimony.groupBy({ by: ['status'], _count: true }),
      this.prisma.feedback.groupBy({ by: ['status'], _count: true }),
      this.prisma.person.count({ where: { pastoralStatus: 'AT_RISK' } }),
    ]);

    return { prayerByStatus, testimonyByStatus, feedbackByStatus, atRiskCount };
  }

  // "One PDF, all 7 categories" (§11.15) — the PDF rendering itself needs a
  // library decision beyond this bundle's scope (same gap as annual giving
  // statements, Phase 9); this returns the same data as JSON instead.
  async monthlyPdf() {
    const [peopleGrowth, training, giving, engagement, events, referrals, pastoral] = await Promise.all([
      this.peopleGrowth(),
      this.training(),
      this.giving(),
      this.engagement(),
      this.events(),
      this.referrals(),
      this.pastoral(),
    ]);

    return { generatedAt: new Date(), peopleGrowth, training, giving, engagement, events, referrals, pastoral };
  }
}
