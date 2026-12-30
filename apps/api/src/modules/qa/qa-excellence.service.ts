import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma, QaServiceKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { londonToUtc } from '../../common/time/london';
import { Actor, QaService } from './qa.service';
import { arrivalOnTime, checklistRounds, isOnlineKind } from './qa-schedule';
import { band, excellenceLabel, FEEDBACK_AREAS, FEEDBACK_LABELS, FeedbackArea, feedbackAreaFor, lateness, mean, round1, runningOrderTiming } from './qa-score';

const MIN = 60_000;

export const MEASURES = [
  { key: 'preparation', label: 'Preparation and readiness' },
  { key: 'punctuality', label: 'Punctuality and discipline' },
  { key: 'quality', label: 'Quality of delivery' },
  { key: 'teamwork', label: 'Teamwork and coordination' },
  { key: 'accountability', label: 'Accountability and reporting' },
] as const;
type MeasureKey = (typeof MEASURES)[number]['key'];

/** "2027-01" → first and last instant of that month in UK time. */
function monthRange(month: string): { from: Date; to: Date } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new BadRequestException('Please choose a month.');
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { from: londonToUtc(`${month}-01`, '00:00'), to: londonToUtc(`${next}-01`, '00:00') };
}

export function monthOf(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit' }).format(d).slice(0, 7);
}

/**
 * QA phase 2: the running order of each service (planned against actual),
 * the congregation's "How was today's service?" feedback, and the monthly
 * departmental scorecard (five measures scored 1-5, worked out from the
 * checks, check-ins and feedback; QA officers adjust and publish).
 */
@Injectable()
export class QaExcellenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly qa: QaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async parishId() {
    return (await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } })).parishId;
  }

  // ── programme (usual order of service) ─────────────────────────────────

  async programme(actor: Actor) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit can see the order of service.');
    const items = await this.prisma.qaProgrammeItem.findMany({ where: { active: true }, orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] });
    return { canEdit: await this.qa.canManageChecklists(actor), items };
  }

  async saveProgramme(actor: Actor, kind: QaServiceKind, items: { label: string; minutes: number }[]) {
    if (!(await this.qa.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers can change the order of service.');
    if (!['SUNDAY', 'MIDWEEK', 'EVENT', 'NIGHT'].includes(kind)) throw new BadRequestException('Choose the kind of service.');
    const clean = (Array.isArray(items) ? items : [])
      .map((i) => ({ label: String(i?.label ?? '').trim().slice(0, 120), minutes: Math.round(Number(i?.minutes)) }))
      .filter((i) => i.label);
    if (!clean.length || clean.some((i) => !Number.isFinite(i.minutes) || i.minutes < 1 || i.minutes > 300)) throw new BadRequestException('Give each part a name and a length in minutes.');
    const parishId = await this.parishId();
    await this.prisma.$transaction([
      this.prisma.qaProgrammeItem.updateMany({ where: { parishId, kind, active: true }, data: { active: false } }),
      this.prisma.qaProgrammeItem.createMany({ data: clean.map((i, n) => ({ parishId, kind, label: i.label, minutes: i.minutes, sortOrder: n })) }),
    ]);
    return { ok: true };
  }

  // ── running order of one service ───────────────────────────────────────

  async runningOrder(actor: Actor, serviceId: string) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit runs the order of service.');
    const service = await this.prisma.qaService.findUnique({ where: { id: serviceId } });
    if (!service) throw new NotFoundException('Service not found.');
    let segments = await this.prisma.qaSegment.findMany({ where: { serviceId }, orderBy: { sortOrder: 'asc' } });
    if (!segments.length) {
      const plan = await this.prisma.qaProgrammeItem.findMany({ where: { kind: service.kind, active: true }, orderBy: { sortOrder: 'asc' } });
      if (plan.length) {
        await this.prisma.qaSegment.createMany({ data: plan.map((p, n) => ({ serviceId, label: p.label, plannedMinutes: p.minutes, sortOrder: n })) });
        segments = await this.prisma.qaSegment.findMany({ where: { serviceId }, orderBy: { sortOrder: 'asc' } });
      }
    }
    const timing = runningOrderTiming(service.startsAt, segments, service.endedAt);
    return { service, segments: segments.map((s, i) => ({ id: s.id, ...timing.segments[i] })), startDelay: timing.startDelay, plannedEnd: timing.plannedEnd, endOverrun: timing.endOverrun, endedAt: service.endedAt };
  }

  /** Mark the next part as started now (the previous one ends). */
  async startSegment(actor: Actor, serviceId: string, segmentId: string) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit runs the order of service.');
    const seg = await this.prisma.qaSegment.findFirst({ where: { id: segmentId, serviceId } });
    if (!seg) throw new NotFoundException('Not found.');
    if (!seg.startedAt) await this.prisma.qaSegment.update({ where: { id: segmentId }, data: { startedAt: new Date(), startedById: actor.sub } });
    return this.runningOrder(actor, serviceId);
  }

  async endService(actor: Actor, serviceId: string) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit runs the order of service.');
    await this.prisma.qaService.update({ where: { id: serviceId }, data: { endedAt: new Date() } });
    return this.runningOrder(actor, serviceId);
  }

  /** Undo the last tap (a mistake). */
  async undo(actor: Actor, serviceId: string) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit runs the order of service.');
    const service = await this.prisma.qaService.findUnique({ where: { id: serviceId } });
    if (service?.endedAt) await this.prisma.qaService.update({ where: { id: serviceId }, data: { endedAt: null } });
    else {
      const last = await this.prisma.qaSegment.findFirst({ where: { serviceId, startedAt: { not: null } }, orderBy: { sortOrder: 'desc' } });
      if (last) await this.prisma.qaSegment.update({ where: { id: last.id }, data: { startedAt: null, startedById: null } });
    }
    return this.runningOrder(actor, serviceId);
  }

  // ── congregation feedback ──────────────────────────────────────────────

  /** The service people can give feedback on now: from its start until the end of the next day. */
  async feedbackService(now = new Date()) {
    const parishId = await this.qa.ensureServices(now);
    return this.prisma.qaService.findFirst({
      where: { parishId, startsAt: { lte: new Date(now.getTime() + 30 * MIN) }, endsAt: { gte: new Date(now.getTime() - 36 * 60 * MIN) } },
      orderBy: { startsAt: 'desc' },
    });
  }

  async feedbackOpen(personId: string | null, now = new Date()) {
    const s = await this.feedbackService(now);
    if (!s) return { open: false as const };
    const given = personId ? Boolean(await this.prisma.qaFeedback.findFirst({ where: { serviceId: s.id, personId } })) : false;
    return { open: true as const, serviceId: s.id, name: s.name, startsAt: s.startsAt, given };
  }

  async giveFeedback(personId: string | null, body: Partial<Record<FeedbackArea, number>> & { serviceId?: string; comment?: string }, now = new Date()) {
    const s = await this.feedbackService(now);
    if (!s || (body.serviceId && body.serviceId !== s.id)) throw new BadRequestException('Feedback for this service has closed. Thank you!');
    const ratings: Partial<Record<FeedbackArea, number | null>> = {};
    for (const a of FEEDBACK_AREAS) {
      const v = body[a];
      ratings[a] = v === undefined || v === null ? null : Number.isInteger(v) && v >= 1 && v <= 5 ? v : NaN;
      if (Number.isNaN(ratings[a])) throw new BadRequestException('Scores are from 1 to 5.');
    }
    if (FEEDBACK_AREAS.every((a) => ratings[a] === null)) throw new BadRequestException('Please give at least one score.');
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1000) || null : null;
    const existing = personId ? await this.prisma.qaFeedback.findFirst({ where: { serviceId: s.id, personId } }) : null;
    if (existing) await this.prisma.qaFeedback.update({ where: { id: existing.id }, data: { ...ratings, comment } as Prisma.QaFeedbackUpdateInput });
    else await this.prisma.qaFeedback.create({ data: { serviceId: s.id, personId, ...ratings, comment } as Prisma.QaFeedbackUncheckedCreateInput });
    return { ok: true };
  }

  async feedbackSummary(serviceIds: string[]) {
    const rows = await this.prisma.qaFeedback.findMany({ where: { serviceId: { in: serviceIds } } });
    const averages = Object.fromEntries(FEEDBACK_AREAS.map((a) => [a, mean(rows.map((r) => r[a]))])) as Record<FeedbackArea, number | null>;
    return { responses: rows.length, averages, overall: mean(FEEDBACK_AREAS.map((a) => averages[a])), comments: rows.filter((r) => r.comment).map((r) => ({ comment: r.comment!, at: r.createdAt })) };
  }

  // ── monthly scorecards ─────────────────────────────────────────────────

  private async servicesIn(month: string, now = new Date()) {
    const { from, to } = monthRange(month);
    return this.prisma.qaService.findMany({ where: { startsAt: { gte: from, lt: to < now ? to : now } }, orderBy: { startsAt: 'asc' } });
  }

  /** Works out one department's five measures for a month, with how each was worked out. */
  async compute(teamId: string, month: string, now = new Date()) {
    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId }, select: { id: true, name: true } });
    if (!team) throw new NotFoundException('Department not found.');
    const services = await this.servicesIn(month, now);
    const lists = await this.prisma.qaChecklist.findMany({ where: { teamId } });
    const runs = await this.prisma.qaCheckRun.findMany({ where: { serviceId: { in: services.map((s) => s.id) }, checklistId: { in: lists.map((l) => l.id) } }, include: { results: true } });
    const members = await this.prisma.teamMembership.findMany({ where: { teamId }, select: { personId: true } });

    let readyExpected = 0, readyOnTime = 0, allExpected = 0, allDone = 0, memberSlots = 0, onTimeArrivals = 0, anyArrivals = 0;
    for (const s of services) {
      const applying = lists.filter((l) => l.active && l.appliesTo.includes(s.kind));
      if (!applying.length) continue;
      for (const l of applying) {
        for (const r of checklistRounds(l, s)) {
          if (r.dueAt > now) continue;
          const run = runs.find((x) => x.serviceId === s.id && x.checklistId === l.id && x.round === r.round);
          allExpected++;
          if (run) allDone++;
          if (r.round === 0 && l.anchor === 'START') {
            readyExpected++;
            if (run && run.submittedAt <= r.dueAt) readyOnTime++;
          }
        }
      }
      if (!isOnlineKind(s.kind) && members.length) {
        const arrivals = await this.prisma.qaArrival.findMany({ where: { serviceId: s.id } });
        if (arrivals.length) anyArrivals++;
        const call = Math.max(...applying.map((l) => l.callMinutesBefore));
        memberSlots += members.length;
        for (const m of members) {
          const a = arrivals.find((x) => x.personId === m.personId);
          if (a && arrivalOnTime(a.arrivedAt, s.startsAt, [call]).onTime) onTimeArrivals++;
        }
      }
    }

    const results = runs.flatMap((r) => r.results);
    const answered = results.filter((r) => r.status !== 'NA');
    const passed = answered.filter((r) => r.status === 'PASS' && !r.qaFailed).length;
    const rated = results.filter((r) => r.rating);
    const passRatio = answered.length ? passed / answered.length : null;
    const area = feedbackAreaFor(team.name);
    const fb = area ? await this.feedbackSummary(services.map((s) => s.id)) : null;
    const fbScore = area && fb ? fb.averages[area] : null;

    const { from, to } = monthRange(month);
    const issues = await this.prisma.qaIssue.findMany({ where: { teamId, createdAt: { gte: from, lt: to } } });
    const quick = issues.filter((i) => i.resolvedAt && i.resolvedAt.getTime() - i.createdAt.getTime() <= 7 * 86400_000).length;

    const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');
    const auto: Record<MeasureKey, { score: number | null; basis: string }> = {
      preparation: { score: band(readyExpected ? readyOnTime / readyExpected : null), basis: readyExpected ? `${readyOnTime} of ${readyExpected} readiness checklists done on time (${pct(readyOnTime, readyExpected)})` : 'No readiness checklists due this month' },
      punctuality: { score: anyArrivals ? band(memberSlots ? onTimeArrivals / memberSlots : null) : null, basis: anyArrivals ? `${onTimeArrivals} on-time check-ins out of ${memberSlots} expected (${pct(onTimeArrivals, memberSlots)})` : 'Door check-in not used yet this month' },
      quality: {
        score: mean([band(passRatio), rated.length ? round1(rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) : null, fbScore]),
        basis: [
          answered.length ? `${passed} of ${answered.length} checklist items done (${pct(passed, answered.length)})` : 'No checklist items answered',
          rated.length ? `average score ${round1(rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length)}/5` : null,
          area ? (fbScore !== null ? `congregation rated ${FEEDBACK_LABELS[area].toLowerCase()} ${fbScore}/5` : `no congregation feedback on ${FEEDBACK_LABELS[area].toLowerCase()} yet`) : null,
        ].filter(Boolean).join('; '),
      },
      teamwork: { score: null, basis: 'Scored by the QA unit' },
      accountability: {
        score: mean([band(allExpected ? allDone / allExpected : null), issues.length ? band(quick / issues.length) : null]),
        basis: [allExpected ? `${allDone} of ${allExpected} checklists filled in (${pct(allDone, allExpected)})` : 'No checklists due', issues.length ? `${quick} of ${issues.length} issues fixed within a week` : null].filter(Boolean).join('; '),
      },
    };
    // Every department starts each month on 5/5 for every measure and keeps it
    // unless something is missed: no evidence yet means full marks, not zero.
    for (const k of Object.keys(auto) as MeasureKey[]) {
      if (auto[k].score === null) {
        auto[k] = { score: 5, basis: k === 'teamwork' ? 'Starts at 5; the QA unit lowers it if needed' : `Starts at 5 (${auto[k].basis.charAt(0).toLowerCase()}${auto[k].basis.slice(1)})` };
      }
    }
    return { team: { id: team.id, name: team.name.trim() }, services: services.length, auto };
  }

  private async card(teamId: string, month: string, now = new Date()) {
    const [c, saved] = await Promise.all([this.compute(teamId, month, now), this.prisma.qaScorecard.findUnique({ where: { teamId_month: { teamId, month } } })]);
    const overrides = (saved?.overrides as Partial<Record<MeasureKey, number>> | null) ?? {};
    const measures = MEASURES.map((m) => {
      const o = overrides[m.key];
      const score = typeof o === 'number' ? o : c.auto[m.key].score;
      return { key: m.key, label: m.label, auto: c.auto[m.key].score, score, adjusted: typeof o === 'number', basis: c.auto[m.key].basis };
    });
    const overall = mean(measures.map((m) => m.score));
    return { ...c, month, measures, overall, rating: excellenceLabel(overall), comment: saved?.comment ?? null, hodResponse: saved?.hodResponse ?? null, publishedAt: saved?.publishedAt ?? null };
  }

  /** QA officers see every department's card; heads of department see their own once published. */
  async scorecards(actor: Actor, month: string, now = new Date()) {
    monthRange(month);
    const officer = await this.qa.isOfficer(actor);
    const led = officer ? [] : await this.qa.ledTeamIds(actor.sub);
    const teamIds = [...new Set((await this.prisma.qaChecklist.findMany({ where: { teamId: { not: null } }, select: { teamId: true } })).map((c) => c.teamId!))];
    const visible = officer ? teamIds : teamIds.filter((t) => led.includes(t));
    const cards = [];
    for (const t of visible) {
      const c = await this.card(t, month, now);
      if (officer || c.publishedAt) cards.push(c);
    }
    cards.sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));
    return { officer, canEdit: await this.qa.canManageChecklists(actor), month, cards, church: officer ? await this.churchSummary(month, now) : null };
  }

  async scorecard(actor: Actor, teamId: string, month: string, now = new Date()) {
    const officer = await this.qa.isOfficer(actor);
    if (!officer && !(await this.qa.ledTeamIds(actor.sub)).includes(teamId)) throw new ForbiddenException('You can see your own department\'s scorecard.');
    const c = await this.card(teamId, month, now);
    if (!officer && !c.publishedAt) throw new ForbiddenException('This scorecard has not been shared yet.');
    return { officer, canEdit: await this.qa.canManageChecklists(actor), ...c };
  }

  async saveScorecard(actor: Actor, teamId: string, month: string, body: { overrides?: Record<string, number | null>; comment?: string; publish?: boolean }) {
    if (!(await this.qa.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers score departments.');
    monthRange(month);
    const overrides: Record<string, number> = {};
    for (const m of MEASURES) {
      const v = body.overrides?.[m.key];
      if (v === null || v === undefined) continue;
      if (!Number.isInteger(v) || v < 1 || v > 5) throw new BadRequestException('Scores are from 1 to 5.');
      overrides[m.key] = v;
    }
    const parishId = await this.parishId();
    const publish = body.publish === true;
    const existing = await this.prisma.qaScorecard.findUnique({ where: { teamId_month: { teamId, month } } });
    const data = { overrides, comment: body.comment?.trim().slice(0, 2000) || null, ...(publish ? { publishedAt: new Date(), publishedById: actor.sub } : {}) };
    await this.prisma.qaScorecard.upsert({ where: { teamId_month: { teamId, month } }, create: { parishId, teamId, month, ...data }, update: data });
    const card = await this.card(teamId, month);
    if (publish && !existing?.publishedAt) {
      const leaders = await this.qa.teamLeaders(teamId);
      if (leaders.length) {
        const monthName = new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
        await this.notifications.deliverNow(leaders, {
          type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.scorecard', respectPreferences: false,
          subject: `${card.team.name}: ${monthName} scorecard (${card.overall ?? '–'}/5, ${card.rating})`,
          body: [
            ...card.measures.map((m) => `${m.label}: ${m.score ?? '–'}/5`),
            card.comment ? `\nFrom the QA unit: ${card.comment}` : '',
            `\nSee it and reply: ${this.qa.site}/portal/qa/scorecards/${teamId}?month=${month}`,
          ].join('\n'),
        });
      }
    }
    return card;
  }

  async respond(actor: Actor, teamId: string, month: string, text: string) {
    if (!(await this.qa.ledTeamIds(actor.sub)).includes(teamId)) throw new ForbiddenException('Only the head of this department can reply.');
    const saved = await this.prisma.qaScorecard.findUnique({ where: { teamId_month: { teamId, month } } });
    if (!saved?.publishedAt) throw new BadRequestException('This scorecard has not been shared yet.');
    await this.prisma.qaScorecard.update({ where: { id: saved.id }, data: { hodResponse: String(text ?? '').trim().slice(0, 2000) || null } });
    return this.card(teamId, month);
  }

  /** Church-wide picture for a month: readiness, start times and the congregation's ratings. */
  async churchSummary(month: string, now = new Date()) {
    const services = await this.servicesIn(month, now);
    let delays: number[] = [];
    const overruns: number[] = [];
    for (const s of services) {
      const segs = await this.prisma.qaSegment.findMany({ where: { serviceId: s.id }, orderBy: { sortOrder: 'asc' } });
      if (!segs.length) continue;
      const t = runningOrderTiming(s.startsAt, segs, s.endedAt);
      if (t.startDelay !== null) delays.push(t.startDelay);
      if (t.endOverrun !== null) overruns.push(t.endOverrun);
    }
    delays = delays.filter((d) => Number.isFinite(d));
    const fb = await this.feedbackSummary(services.map((s) => s.id));
    const avgDelay = delays.length ? round1(delays.reduce((a, b) => a + b, 0) / delays.length) : null;
    const avgOverrun = overruns.length ? round1(overruns.reduce((a, b) => a + b, 0) / overruns.length) : null;
    const serviceDelivery = mean([lateness(avgDelay === null ? null : Math.max(0, avgDelay)), lateness(avgOverrun === null ? null : Math.max(0, avgOverrun)), fb.averages.timing]);
    return { services: services.length, avgStartDelay: avgDelay, avgEndOverrun: avgOverrun, serviceDelivery, feedback: fb };
  }

  /** On the 1st of each month, remind QA officers to review and share last month's scorecards. */
  async monthlyReminder(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric' }).format(now);
    if (day !== '1') return;
    const last = monthOf(new Date(now.getTime() - 2 * 86400_000));
    if (!(await claim(`qa-scorecards:${last}`))) return;
    const officers = await this.qa.officerRecipients();
    await this.notifications.deliverNow(officers, {
      type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.scorecards.ready', respectPreferences: false,
      subject: `Department scorecards for ${new Date(`${last}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} are ready to review`,
      body: `Check the scores, add teamwork and comments, then share each department's card with its head.\n\nOpen: ${this.qa.site}/portal/qa/scorecards?month=${last}`,
    });
  }
}
