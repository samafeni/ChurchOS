import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { church } from '@churchos/church-config';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import * as qrcode from 'qrcode';
import { NotificationType, QaItemStatus, QaServiceKind, RoleName } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { londonLabel } from '../../common/time/london';
import { arrivalOnTime, checklistRounds, isOnlineKind, ONLINE_KINDS, roundState, serviceSlots, RoundState } from './qa-schedule';
import { FEEDBACK_AREAS, FEEDBACK_LABELS, mean, runningOrderTiming } from './qa-score';

const MIN = 60_000;
/** Days after a service that its checks can still be filled in. */
export const CATCH_UP_DAYS = 7;

export interface Actor {
  sub: string;
  roles: RoleName[];
}

export interface ResultInput {
  itemId: string;
  status?: QaItemStatus;
  // Yes / No questions.
  answer?: boolean | null;
  rating?: number | null;
  note?: string | null;
}

export interface ChecklistInput {
  name: string;
  anchor?: 'START' | 'END';
  teamId?: string | null;
  appliesTo: QaServiceKind[];
  rated?: boolean;
  opensMinutesBefore: number;
  dueMinutesBefore: number;
  repeatEveryMinutes?: number | null;
  callMinutesBefore: number;
  active?: boolean;
  items: { id?: string; label: string; kind?: 'CHECK' | 'YESNO'; flagOn?: boolean; urgent?: boolean }[];
}

const dayDate = (d: Date) => `${d.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long' })} ${d.toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
const hhmm = (d: Date) => d.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });

/**
 * Quality Assurance (QAESD): department readiness checklists before each
 * service, facilities checks (some repeated during the service), workers'
 * arrival check-in and issues to fix. Heads of department fill in their own
 * department's checklist; QA officers see everything, verify and follow up.
 */
@Injectable()
export class QaService implements OnApplicationBootstrap {
  private readonly logger = new Logger(QaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  // The church's first QA officers (church-config qa.officers), only while there
  // are none, so Super Admins' later changes stay. A first name counts only when
  // exactly one person has it.
  async onApplicationBootstrap() {
    await this.seedChurchQa();
    try {
      if (await this.prisma.qaOfficer.count()) return;
      for (const o of church.qa.officers) {
        const where = o.email
          ? { email: { equals: o.email, mode: 'insensitive' as const } }
          : { firstName: { equals: o.firstName ?? '', mode: 'insensitive' as const }, NOT: { email: { endsWith: '@deleted.invalid' } } };
        const found = await this.prisma.person.findMany({ where, select: { id: true }, take: 2 });
        if (found.length === 1) await this.prisma.qaOfficer.upsert({ where: { personId: found[0].id }, create: { personId: found[0].id }, update: {} });
      }
    } catch (err) {
      this.logger.warn(`Could not add the first QA officers: ${(err as Error).message}`);
    }
  }

  /**
   * The church's own QA set-up from its config, put in place once:
   * - its starting running orders, only while a service kind still has the general one
   *   every church started with (never over the QA officers' own edits);
   * - the checklist for its daily online prayer meeting, if it holds one.
   */
  async seedChurchQa(): Promise<void> {
    let parish: { id: string } | null = null;
    try {
      parish = await this.prisma.parish.findFirst({ select: { id: true } });
    } catch {
      return;
    }
    if (!parish) return;
    const parishId = parish.id;
    const once = async (key: string, work: () => Promise<void>) => {
      try {
        if (await this.prisma.dailyJobRun.findUnique({ where: { job_runDate: { job: key, runDate: 'once' } } })) return;
        await work();
        await this.prisma.dailyJobRun.create({ data: { job: key, runDate: 'once' } });
      } catch (err) {
        this.logger.warn(`Could not set up ${key}: ${(err as Error).message}`);
      }
    };
    for (const [kind, items] of Object.entries(church.qa.programme ?? {}) as [QaServiceKind, { label: string; minutes: number }[]][]) {
      if (!items?.length) continue;
      await once(`qa-programme:${kind}`, async () => {
        const current = await this.prisma.qaProgrammeItem.findMany({ where: { parishId, kind, templateId: null, active: true }, orderBy: { sortOrder: 'asc' }, select: { label: true, minutes: true } });
        if (current.length && !sameProgramme(current, GENERAL_PROGRAMME[kind] ?? [])) return; // edited by the church: leave it
        await this.prisma.$transaction([
          this.prisma.qaProgrammeItem.deleteMany({ where: { parishId, kind, templateId: null } }),
          this.prisma.qaProgrammeItem.createMany({ data: items.map((i, n) => ({ parishId, kind, label: i.label, minutes: i.minutes, sortOrder: n })) }),
        ]);
      });
    }
    const night = church.qa.night;
    if (night) {
      await once('qa-night-checklist', async () => {
        if (await this.prisma.qaChecklist.count({ where: { parishId, appliesTo: { has: QaServiceKind.NIGHT } } })) return;
        await this.prisma.qaChecklist.create({
          data: {
            parishId, name: night.checklist.name, teamId: null, appliesTo: [QaServiceKind.NIGHT], rated: false,
            opensMinutesBefore: 30, dueMinutesBefore: 5, callMinutesBefore: 10, sortOrder: 20,
            items: { create: night.checklist.items.map((label, n) => ({ label, sortOrder: n })) },
          },
        });
      });
    }
  }

  // ── who can do what ─────────────────────────────────────────────────────

  /**
   * The QA unit: Super Admins and QA officers only. They see the whole
   * QAESD dashboard (board, every check, issues, scorecards, running order).
   * Everyone else, Admins and MICs included, sees only the departments they lead.
   */
  async isOfficer(actor: Actor): Promise<boolean> {
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    return Boolean(await this.prisma.qaOfficer.findUnique({ where: { personId: actor.sub } }));
  }

  /**
   * Only Super Admins and QA officers set the standard: add, edit, move or remove
   * checklists and their items. Heads of department fill them in but can't change them.
   */
  async canManageChecklists(actor: Actor): Promise<boolean> {
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    return Boolean(await this.prisma.qaOfficer.findUnique({ where: { personId: actor.sub } }));
  }

  /** Departments this person leads: HOD or holding a position (deputy, secretary...). */
  async ledTeamIds(personId: string): Promise<string[]> {
    const [hod, positions] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { personId, isHod: true }, select: { teamId: true } }),
      this.prisma.teamPositionHolder.findMany({ where: { personId }, select: { position: { select: { teamId: true } } } }),
    ]);
    return [...new Set([...hod.map((h) => h.teamId), ...positions.map((p) => p.position.teamId)])];
  }

  private async canFill(actor: Actor, checklist: { teamId: string | null }): Promise<boolean> {
    if (await this.isOfficer(actor)) return true;
    return Boolean(checklist.teamId && (await this.ledTeamIds(actor.sub)).includes(checklist.teamId));
  }

  private async parishId(): Promise<string> {
    const s = await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } });
    return s.parishId;
  }

  // ── services ────────────────────────────────────────────────────────────

  /** Makes sure this week's services exist (Sunday, midweek, published events). */
  async ensureServices(now = new Date()) {
    const parishId = await this.parishId();
    const events = await this.prisma.event.findMany({
      where: { parishId, cancelledAt: null, publishState: { not: 'DRAFT' }, startsAt: { gte: new Date(now.getTime() - 2 * 86400_000), lte: new Date(now.getTime() + 10 * 86400_000) } },
      select: { id: true, title: true, startsAt: true, endsAt: true },
    });
    const slots = serviceSlots(now, events);
    for (const s of slots) {
      await this.prisma.qaService.upsert({
        where: { parishId_kind_startsAt: { parishId, kind: s.kind, startsAt: s.startsAt } },
        create: { parishId, kind: s.kind, name: s.name, startsAt: s.startsAt, endsAt: s.endsAt, eventId: s.eventId ?? null },
        update: { name: s.name, endsAt: s.endsAt },
      });
    }
    // Services that are no longer on the schedule (an event moved or cancelled, or replaced, like
    // Night Prayers on Crossover night) go, but only future ones nobody has started: no checks,
    // arrivals, issues, order of service or feedback, never sent and not added by hand.
    const keep = slots.map((s) => ({ kind: s.kind, startsAt: s.startsAt }));
    try {
      await this.prisma.qaService.deleteMany({
        where: {
          parishId, manual: false, orderSentAt: null,
          startsAt: { gt: now, lte: new Date(now.getTime() + 8 * 86400_000) },
          NOT: keep.length ? { OR: keep } : undefined,
          runs: { none: {} }, arrivals: { none: {} }, issues: { none: {} }, segments: { none: {} }, feedback: { none: {} },
        },
      });
    } catch (err) {
      this.logger.warn(`Could not tidy old services: ${(err as Error).message}`);
    }
    return parishId;
  }

  /** Services from the start of today to the next 8 days. */
  async upcoming(now = new Date()) {
    const parishId = await this.ensureServices(now);
    const from = new Date(now.getTime() - 12 * 60 * MIN);
    return this.prisma.qaService.findMany({
      where: { parishId, endsAt: { gte: from }, startsAt: { lte: new Date(now.getTime() + 8 * 86400_000) } },
      orderBy: { startsAt: 'asc' },
    });
  }

  private async checklistsFor(kind: QaServiceKind) {
    return this.prisma.qaChecklist.findMany({
      where: { active: true, appliesTo: { has: kind } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { items: { where: { active: true }, orderBy: { sortOrder: 'asc' } } },
    });
  }

  private async teamNames(ids: (string | null)[]) {
    const teams = await this.prisma.ministryTeam.findMany({ where: { id: { in: ids.filter((x): x is string => Boolean(x)) } }, select: { id: true, name: true } });
    return new Map(teams.map((t) => [t.id, t.name.trim()]));
  }

  /** The checks this person can fill in for each upcoming service, with their state. */
  async myChecks(actor: Actor, now = new Date()) {
    const officer = await this.isOfficer(actor);
    const led = officer ? [] : await this.ledTeamIds(actor.sub);
    const services = await this.upcoming(now);
    const canManage = await this.canManageChecklists(actor);
    const out = [];
    // Past services (up to a week) with checks still to do, so they can be caught up.
    const past = await this.prisma.qaService.findMany({
      where: { endsAt: { gte: new Date(now.getTime() - CATCH_UP_DAYS * 24 * 60 * MIN), lt: new Date(now.getTime() - 12 * 60 * MIN) } },
      orderBy: { startsAt: 'desc' },
    });
    for (const s of [...services.slice(0, 4), ...past]) {
      const isPast = past.includes(s);
      const lists = (await this.checklistsFor(s.kind)).filter((c) => officer || (c.teamId && led.includes(c.teamId)));
      if (!lists.length) continue;
      const runs = await this.prisma.qaCheckRun.findMany({ where: { serviceId: s.id }, select: { checklistId: true, round: true, submittedAt: true, verifiedAt: true } });
      const names = await this.teamNames(lists.map((c) => c.teamId));
      const checks = lists.flatMap((c) =>
        checklistRounds(c, s).map((r) => {
          const run = runs.find((x) => x.checklistId === c.id && x.round === r.round);
          return { checklistId: c.id, name: c.name, team: c.teamId ? names.get(c.teamId) ?? null : null, anchor: c.anchor, round: r.round, opensAt: r.opensAt, dueAt: r.dueAt, state: roundState(r, run, now), items: c.items.length };
        }),
      );
      const shown = isPast ? checks.filter((c) => c.state === 'overdue') : checks;
      if (shown.length) out.push({ service: s, past: isPast, checks: shown });
    }
    return { officer, canManage, services: out };
  }

  // ── filling in a checklist ──────────────────────────────────────────────

  async form(actor: Actor, serviceId: string, checklistId: string, round: number, now = new Date()) {
    const [service, checklist] = await Promise.all([
      this.prisma.qaService.findUnique({ where: { id: serviceId } }),
      this.prisma.qaChecklist.findUnique({ where: { id: checklistId }, include: { items: { where: { active: true }, orderBy: { sortOrder: 'asc' } } } }),
    ]);
    if (!service || !checklist) throw new NotFoundException('Check not found.');
    if (!(await this.canFill(actor, checklist))) throw new ForbiddenException('Only the head of this department or a QA officer can fill this in.');
    const r = checklistRounds(checklist, service).find((x) => x.round === round);
    if (!r) throw new NotFoundException('Check not found.');
    const run = await this.prisma.qaCheckRun.findUnique({ where: { serviceId_checklistId_round: { serviceId, checklistId, round } }, include: { results: true } });
    const team = checklist.teamId ? (await this.teamNames([checklist.teamId])).get(checklist.teamId) ?? null : null;
    return { service, checklist: { ...checklist, team }, round: r, state: roundState(r, run, now), run, officer: await this.isOfficer(actor) };
  }

  async submit(actor: Actor, serviceId: string, checklistId: string, round: number, results: ResultInput[], notes: string | null, now = new Date()) {
    const f = await this.form(actor, serviceId, checklistId, round, now);
    if (now < f.round.opensAt) throw new BadRequestException(`This check opens at ${hhmm(f.round.opensAt)}.`);
    // Officers are often worshipping during the service too, so checks can be
    // filled in or corrected for a week afterwards (counted as late if after the due time).
    if (now.getTime() > f.service.endsAt.getTime() + CATCH_UP_DAYS * 24 * 60 * MIN) throw new BadRequestException(`This service was more than ${CATCH_UP_DAYS} days ago, so its checks can no longer be changed.`);
    if (f.run?.verifiedAt) throw new BadRequestException('A QA officer has already verified this check.');
    const items = new Map(f.checklist.items.map((i) => [i.id, i]));
    if (!Array.isArray(results)) throw new BadRequestException('Please answer the checklist.');
    const clean = results
      .filter((r) => r && items.has(r.itemId))
      .map((r) => {
        const item = items.get(r.itemId)!;
        const note = typeof r.note === 'string' ? r.note.trim().slice(0, 500) || null : null;
        if (item.kind === 'YESNO') {
          if (typeof r.answer !== 'boolean') return null;
          // The answer that needs attention counts as "not done" so it is followed up.
          return { itemId: r.itemId, status: r.answer === item.flagOn ? ('FAIL' as const) : ('PASS' as const), answer: r.answer, rating: null, note };
        }
        if (!r.status || !['PASS', 'FAIL', 'NA'].includes(r.status)) return null;
        return {
          itemId: r.itemId,
          status: r.status,
          answer: null,
          rating: f.checklist.rated && r.status !== 'NA' && r.rating ? Math.max(1, Math.min(5, Math.round(r.rating))) : null,
          note,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    if (clean.length !== items.size) throw new BadRequestException('Please answer every item (use N/A where it does not apply).');
    if (f.checklist.rated && clean.some((r) => items.get(r.itemId)!.kind !== 'YESNO' && r.status !== 'NA' && !r.rating)) throw new BadRequestException('Please give each area a score from 1 to 5.');

    const run = await this.prisma.qaCheckRun.upsert({
      where: { serviceId_checklistId_round: { serviceId, checklistId, round } },
      create: { serviceId, checklistId, round, dueAt: f.round.dueAt, submittedById: actor.sub, submittedAt: now, notes: notes?.trim() || null },
      update: { submittedById: actor.sub, notes: notes?.trim() || null },
    });
    await this.prisma.qaCheckResult.deleteMany({ where: { runId: run.id } });
    await this.prisma.qaCheckResult.createMany({ data: clean.map((r) => ({ runId: run.id, ...r })) });

    // Anything failed or scored 3 or less becomes an issue to fix (once).
    const flagged = (r: (typeof clean)[number]) => items.get(r.itemId)!.kind === 'YESNO' && r.status === 'FAIL';
    if (clean.some((r) => flagged(r) && !r.note)) throw new BadRequestException('Please add a few words for each question that needs attention.');
    const problems = clean.filter((r) => r.status === 'FAIL' || (r.rating !== null && r.rating <= 3));
    const before = new Set((f.run?.results ?? []).filter((x) => x.status === 'FAIL').map((x) => x.itemId));
    for (const p of problems) {
      const item = items.get(p.itemId)!;
      await this.raiseIssue(f.service, f.checklist, item.label, p.note ?? (p.rating ? `Scored ${p.rating}/5` : null), actor.sub);
      // Someone unwell and the like: the pastors hear straight away (once).
      if (item.urgent && p.status === 'FAIL' && !before.has(p.itemId)) {
        await this.notifications.alertPastors(
          `Urgent from ${f.checklist.name}: ${item.label}`,
          `${f.service.name}, ${londonLabel(f.service.startsAt)}\n\n${item.label}\nAnswer: ${p.answer ? 'Yes' : 'No'}\n${p.note ?? ''}`,
          `${this.site}/portal/qa/check/${serviceId}/${checklistId}?round=${round}`,
          NotificationType.FOLLOW_UP,
        );
      }
    }
    return { ok: true, onTime: (f.run?.submittedAt ?? now) <= f.round.dueAt, issues: problems.length };
  }

  private async raiseIssue(service: { id: string; parishId: string; name: string }, checklist: { id: string; name: string; teamId: string | null }, label: string, note: string | null, by: string) {
    const title = `${checklist.name}: ${label}`;
    const exists = await this.prisma.qaIssue.findFirst({ where: { serviceId: service.id, checklistId: checklist.id, title, status: 'OPEN' } });
    if (exists) return exists;
    return this.prisma.qaIssue.create({ data: { parishId: service.parishId, serviceId: service.id, checklistId: checklist.id, teamId: checklist.teamId, title, note, raisedById: by } });
  }

  /** A QA officer confirms a check, marking anything they found not actually done. */
  async verify(actor: Actor, runId: string, failedItemIds: string[], note: string | null) {
    if (!(await this.isOfficer(actor))) throw new ForbiddenException('Only QA officers can verify checks.');
    const run = await this.prisma.qaCheckRun.findUnique({ where: { id: runId }, include: { service: true, checklist: true, results: { include: { item: true } } } });
    if (!run) throw new NotFoundException('Check not found.');
    for (const r of run.results.filter((x) => failedItemIds.includes(x.itemId))) {
      await this.prisma.qaCheckResult.update({ where: { id: r.id }, data: { qaFailed: true } });
      await this.raiseIssue(run.service, run.checklist, r.item.label, note?.trim() || 'Found not done on QA check', actor.sub);
    }
    return this.prisma.qaCheckRun.update({ where: { id: runId }, data: { verifiedById: actor.sub, verifiedAt: new Date(), notes: [run.notes, note?.trim() ? `QA: ${note.trim()}` : null].filter(Boolean).join('\n') || null } });
  }

  // ── live board for QA officers ──────────────────────────────────────────

  async board(actor: Actor, serviceId: string, now = new Date()) {
    if (!(await this.isOfficer(actor))) throw new ForbiddenException('Only QA officers can see the board.');
    return this.boardData(serviceId, now);
  }

  private async boardData(serviceId: string, now = new Date()) {
    const service = await this.prisma.qaService.findUnique({ where: { id: serviceId } });
    if (!service) throw new NotFoundException('Service not found.');
    const lists = await this.checklistsFor(service.kind);
    const runs = await this.prisma.qaCheckRun.findMany({ where: { serviceId }, include: { results: true } });
    const names = await this.teamNames(lists.map((c) => c.teamId));
    const people = await this.prisma.person.findMany({ where: { id: { in: runs.map((r) => r.submittedById) } }, select: { id: true, firstName: true, lastName: true } });
    const who = new Map(people.map((p) => [p.id, `${p.firstName} ${p.lastName}`.trim()]));

    const checks = lists.flatMap((c) =>
      checklistRounds(c, service).map((r) => {
        const run = runs.find((x) => x.checklistId === c.id && x.round === r.round);
        const passed = run ? run.results.filter((x) => x.status !== 'FAIL' && !x.qaFailed).length : 0;
        const rated = run ? run.results.filter((x) => x.rating) : [];
        return {
          checklistId: c.id, name: c.name, teamId: c.teamId, team: c.teamId ? names.get(c.teamId) ?? null : null, anchor: c.anchor, round: r.round, opensAt: r.opensAt, dueAt: r.dueAt,
          state: roundState(r, run, now) as RoundState,
          runId: run?.id ?? null, submittedAt: run?.submittedAt ?? null, submittedBy: run ? who.get(run.submittedById) ?? null : null,
          items: c.items.length, passed, failed: run ? run.results.length - passed : 0,
          score: rated.length ? Math.round((rated.reduce((s, x) => s + (x.rating ?? 0), 0) / rated.length) * 10) / 10 : null,
        };
      }),
    );
    const readiness = checks.filter((c) => c.round === 0 && c.anchor === 'START');
    const ready = readiness.filter((c) => c.state === 'done' || c.state === 'verified').length;
    const closing = checks.filter((c) => c.anchor === 'END');

    return {
      service,
      summary: {
        checks: readiness.length,
        readyOnTime: ready,
        late: readiness.filter((c) => c.state === 'late').length,
        overdue: checks.filter((c) => c.state === 'overdue').length,
        readinessPercent: readiness.length ? Math.round((ready / readiness.length) * 100) : null,
        afterService: closing.length,
        afterServiceDone: closing.filter((c) => c.state === 'done' || c.state === 'late' || c.state === 'verified').length,
      },
      checks,
      arrivals: await this.arrivalSummary(service, lists),
      issues: await this.prisma.qaIssue.findMany({ where: { serviceId, status: 'OPEN' }, orderBy: { createdAt: 'asc' } }),
    };
  }

  /** Workers' arrival against their department's call time. */
  private async arrivalSummary(service: { id: string; startsAt: Date; kind: QaServiceKind }, lists: { teamId: string | null; callMinutesBefore: number }[]) {
    const callByTeam = new Map<string, number>();
    for (const c of lists) if (c.teamId) callByTeam.set(c.teamId, Math.max(callByTeam.get(c.teamId) ?? 0, c.callMinutesBefore));
    const teamIds = [...callByTeam.keys()];
    const [members, arrivals, names] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { teamId: { in: teamIds } }, select: { teamId: true, personId: true } }),
      this.prisma.qaArrival.findMany({ where: { serviceId: service.id } }),
      this.teamNames(teamIds),
    ]);
    const teamsOf = new Map<string, string[]>();
    for (const m of members) teamsOf.set(m.personId, [...(teamsOf.get(m.personId) ?? []), m.teamId]);
    const byPerson = new Map(arrivals.map((a) => [a.personId, a]));
    const departments = teamIds.map((teamId) => {
      const ids = members.filter((m) => m.teamId === teamId).map((m) => m.personId);
      let onTime = 0;
      let late = 0;
      for (const id of ids) {
        const a = byPerson.get(id);
        if (!a) continue;
        const calls = (teamsOf.get(id) ?? []).map((t) => callByTeam.get(t) ?? 0);
        if (arrivalOnTime(a.arrivedAt, service.startsAt, calls).onTime) onTime++;
        else late++;
      }
      return { teamId, team: names.get(teamId) ?? 'Department', members: ids.length, onTime, late, notArrived: ids.length - onTime - late, callAt: new Date(service.startsAt.getTime() - (callByTeam.get(teamId) ?? 0) * MIN) };
    });
    return { total: arrivals.length, departments };
  }

  // ── issues ──────────────────────────────────────────────────────────────

  async issues(actor: Actor, status: 'OPEN' | 'RESOLVED' = 'OPEN') {
    const officer = await this.isOfficer(actor);
    const led = officer ? [] : await this.ledTeamIds(actor.sub);
    const rows = await this.prisma.qaIssue.findMany({
      where: { status, ...(officer ? {} : { teamId: { in: led } }) },
      orderBy: { createdAt: status === 'OPEN' ? 'asc' : 'desc' },
      take: 200,
      include: { service: { select: { name: true, startsAt: true } } },
    });
    const names = await this.teamNames(rows.map((r) => r.teamId));
    return rows.map((r) => ({ ...r, team: r.teamId ? names.get(r.teamId) ?? null : null }));
  }

  async resolveIssue(actor: Actor, id: string, resolution: string) {
    const issue = await this.prisma.qaIssue.findUnique({ where: { id } });
    if (!issue) throw new NotFoundException('Issue not found.');
    if (!(await this.isOfficer(actor)) && !(issue.teamId && (await this.ledTeamIds(actor.sub)).includes(issue.teamId))) throw new ForbiddenException('Only the department head or a QA officer can close this.');
    return this.prisma.qaIssue.update({ where: { id }, data: { status: 'RESOLVED', resolvedById: actor.sub, resolvedAt: new Date(), resolution: resolution.trim().slice(0, 500) || 'Fixed' } });
  }

  // ── checklist set-up (QA officers) ──────────────────────────────────────

  /** The checklists, for Super Admins and QA officers to manage. */
  async checklists(actor: Actor) {
    if (!(await this.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers can change checklists.');
    const rows = await this.prisma.qaChecklist.findMany({ orderBy: [{ active: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }], include: { items: { where: { active: true }, orderBy: { sortOrder: 'asc' } } } });
    const teams = await this.prisma.ministryTeam.findMany({ where: { kind: 'DEPARTMENT' }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
    const officers = await this.prisma.qaOfficer.findMany();
    const people = await this.prisma.person.findMany({ where: { id: { in: officers.map((o) => o.personId) } }, select: { id: true, firstName: true, lastName: true } });
    return { officer: true, checklists: rows, departments: teams.map((t) => ({ id: t.id, name: t.name.trim() })), officers: people };
  }

  private validate(input: ChecklistInput) {
    if (!input.name?.trim()) throw new BadRequestException('Give the checklist a name.');
    if (!input.appliesTo?.length) throw new BadRequestException('Choose at least one kind of service.');
    if (!Array.isArray(input.appliesTo) || input.appliesTo.some((k) => !['SUNDAY', 'MIDWEEK', 'EVENT', 'NIGHT'].includes(k))) throw new BadRequestException('Choose the services this applies to.');
    if (!Array.isArray(input.items) || !input.items.some((i) => typeof i?.label === 'string' && i.label.trim())) throw new BadRequestException('Add at least one item.');
    const n = (v: unknown, lo: number, hi: number, label: string) => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw new BadRequestException(`Please check ${label}.`);
    };
    n(input.opensMinutesBefore, -600, 1440, 'when the check opens');
    n(input.dueMinutesBefore, -600, 1440, 'when the check is due');
    if (input.dueMinutesBefore > input.opensMinutesBefore) throw new BadRequestException('The check must be due after it opens.');
    n(input.callMinutesBefore, 0, 600, 'the call time');
    if (input.anchor !== undefined && !['START', 'END'].includes(input.anchor)) throw new BadRequestException('Choose whether the times count from the start or the end of the service.');
    if (input.repeatEveryMinutes != null && input.anchor !== 'END') n(input.repeatEveryMinutes, 10, 600, 'the repeat interval (10 minutes or more)');
  }

  async saveChecklist(actor: Actor, id: string | null, input: ChecklistInput) {
    if (!(await this.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers can change checklists.');
    this.validate(input);
    const data = {
      name: input.name.trim(),
      teamId: input.teamId || null,
      appliesTo: [...new Set(input.appliesTo)],
      rated: Boolean(input.rated),
      anchor: input.anchor === 'END' ? ('END' as const) : ('START' as const),
      opensMinutesBefore: Math.round(input.opensMinutesBefore),
      dueMinutesBefore: Math.round(input.dueMinutesBefore),
      repeatEveryMinutes: input.repeatEveryMinutes && input.anchor !== 'END' ? Math.round(input.repeatEveryMinutes) : null,
      callMinutesBefore: Math.round(input.callMinutesBefore),
      active: input.active ?? true,
    };
    const parishId = await this.parishId();
    const checklist = id
      ? await this.prisma.qaChecklist.update({ where: { id }, data })
      : await this.prisma.qaChecklist.create({ data: { ...data, parishId, sortOrder: await this.prisma.qaChecklist.count() } });
    // Items: keep the ones still listed (so past results stay linked), retire the rest.
    const existing = await this.prisma.qaChecklistItem.findMany({ where: { checklistId: checklist.id } });
    const keep = new Set<string>();
    let order = 0;
    for (const i of input.items) {
      const label = i.label?.trim().slice(0, 200);
      if (!label) continue;
      const match = i.id ? existing.find((e) => e.id === i.id) : undefined;
      const extra = { kind: i.kind === 'YESNO' ? ('YESNO' as const) : ('CHECK' as const), flagOn: i.flagOn !== false, urgent: i.kind === 'YESNO' && Boolean(i.urgent) };
      if (match) {
        keep.add(match.id);
        await this.prisma.qaChecklistItem.update({ where: { id: match.id }, data: { label, ...extra, sortOrder: order++, active: true } });
      } else {
        await this.prisma.qaChecklistItem.create({ data: { checklistId: checklist.id, label, ...extra, sortOrder: order++ } });
      }
    }
    const retire = existing.filter((e) => !keep.has(e.id) && e.active).map((e) => e.id);
    if (retire.length) await this.prisma.qaChecklistItem.updateMany({ where: { id: { in: retire } }, data: { active: false } });
    await this.prisma.auditLog.create({ data: { parishId, actorPersonId: actor.sub, action: id ? 'qa.checklist.update' : 'qa.checklist.create', entityType: 'QaChecklist', entityId: checklist.id, afterJson: { ...data, items: input.items.length } } });
    return checklist;
  }

  /**
   * Removes a checklist. One that has been used is kept for the records and
   * reports, but taken out of use; one never used is deleted.
   */
  async deleteChecklist(actor: Actor, id: string) {
    if (!(await this.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers can change checklists.');
    const c = await this.prisma.qaChecklist.findUnique({ where: { id }, include: { _count: { select: { runs: true } } } });
    if (!c) throw new NotFoundException('Checklist not found.');
    const used = c._count.runs > 0;
    if (used) await this.prisma.qaChecklist.update({ where: { id }, data: { active: false } });
    else await this.prisma.qaChecklist.delete({ where: { id } });
    await this.prisma.auditLog.create({ data: { parishId: c.parishId, actorPersonId: actor.sub, action: used ? 'qa.checklist.retire' : 'qa.checklist.delete', entityType: 'QaChecklist', entityId: id, afterJson: { name: c.name } } });
    return { ok: true, deleted: !used, retired: used };
  }

  async setOfficer(actor: Actor, personId: string, on: boolean) {
    if (!actor.roles.includes('SUPER_ADMIN')) throw new ForbiddenException('Only a Super Admin can change QA officers.');
    if (on) await this.prisma.qaOfficer.upsert({ where: { personId }, create: { personId }, update: {} });
    else await this.prisma.qaOfficer.deleteMany({ where: { personId } });
    return { ok: true };
  }

  // ── arrival check-in (door QR) ──────────────────────────────────────────

  get site(): string {
    return (this.config.get<string>('frontendUrl') || church.siteUrl).replace(/\/$/, '');
  }

  private checkinKey(parishId: string): string {
    return createHmac('sha256', `qa-checkin:${this.config.get<string>('jwt.accessSecret') ?? ''}`).update(parishId).digest('base64url').slice(0, 16);
  }

  async checkinPoster(actor: Actor) {
    if (!(await this.isOfficer(actor))) throw new ForbiddenException('Only QA officers can print the check-in poster.');
    const parishId = await this.parishId();
    const url = `${this.site}/checkin?k=${this.checkinKey(parishId)}`;
    const feedbackUrl = `${this.site}/how-was-it`;
    return {
      url,
      svg: await qrcode.toString(url, { type: 'svg', margin: 1, width: 600 }),
      feedbackUrl,
      feedbackSvg: await qrcode.toString(feedbackUrl, { type: 'svg', margin: 1, width: 600 }),
    };
  }

  /** A worker scanned the door QR: record their (first) arrival at the current in-person service. */
  async checkin(actor: Actor, key: string, now = new Date()) {
    const parishId = await this.ensureServices(now);
    const expected = Buffer.from(this.checkinKey(parishId));
    const given = Buffer.from(String(key ?? ''));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new BadRequestException('This check-in code is not valid. Please scan the poster at the door.');
    const service = await this.prisma.qaService.findFirst({
      where: { parishId, kind: { notIn: [...ONLINE_KINDS] }, startsAt: { lte: new Date(now.getTime() + 3 * 60 * MIN) }, endsAt: { gte: now } },
      orderBy: { startsAt: 'asc' },
    });
    if (!service) throw new BadRequestException('There is no service to check in to right now. Check-in opens 3 hours before a service.');
    const arrival = await this.prisma.qaArrival.upsert({ where: { serviceId_personId: { serviceId: service.id, personId: actor.sub } }, create: { serviceId: service.id, personId: actor.sub, arrivedAt: now }, update: {} });
    const lists = await this.checklistsFor(service.kind);
    const teams = (await this.prisma.teamMembership.findMany({ where: { personId: actor.sub }, select: { teamId: true } })).map((t) => t.teamId);
    const calls = lists.filter((c) => c.teamId && teams.includes(c.teamId)).map((c) => c.callMinutesBefore);
    const { onTime, callAt } = arrivalOnTime(arrival.arrivedAt, service.startsAt, calls);
    return { service: service.name, startsAt: service.startsAt, arrivedAt: arrival.arrivedAt, callAt, onTime, worker: calls.length > 0, already: arrival.arrivedAt < now };
  }

  // ── reminders (every 10 minutes from the daily job) ────────────────────

  /**
   * 20 minutes before a check is due (or as soon as a repeat check opens),
   * remind the department head; when it's overdue, tell the QA officers.
   * `claim` returns true only the first time for a key.
   */
  async remind(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const services = (await this.upcoming(now)).filter((s) => s.startsAt.getTime() - now.getTime() < 24 * 60 * MIN && s.endsAt.getTime() > now.getTime() - 60 * MIN);
    if (!services.length) return 0;
    const officers = await this.officerRecipients();
    let sent = 0;
    for (const s of services) {
      const lists = await this.checklistsFor(s.kind);
      const runs = await this.prisma.qaCheckRun.findMany({ where: { serviceId: s.id }, select: { checklistId: true, round: true } });
      for (const c of lists) {
        for (const r of checklistRounds(c, s)) {
          if (runs.some((x) => x.checklistId === c.id && x.round === r.round)) continue;
          const remindAt = r.round === 0 ? new Date(r.dueAt.getTime() - 20 * MIN) : r.opensAt;
          const label = `${c.name}${r.round ? ` (check ${r.round + 1})` : ''}`;
          const link = `${this.site}/portal/qa/check/${s.id}/${c.id}?round=${r.round}`;
          if (now >= remindAt && now < r.dueAt && (await claim(`qa-remind:${s.id}:${c.id}:${r.round}`))) {
            const owners = c.teamId ? await this.teamLeaders(c.teamId) : [];
            const to = owners.length ? owners : officers;
            await this.notifications.deliverNow(to, {
              type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.reminder', respectPreferences: false,
              subject: `${c.anchor === 'END' ? 'After-service' : 'Readiness'} check due ${hhmm(r.dueAt)}: ${label}`,
              body: `The ${label} checklist for ${s.name} (${londonLabel(s.startsAt)}) is due by ${hhmm(r.dueAt)}.\n\nFill it in here: ${link}`,
            });
            sent++;
          }
          if (now >= r.dueAt && now.getTime() < r.dueAt.getTime() + 60 * MIN && (await claim(`qa-overdue:${s.id}:${c.id}:${r.round}`))) {
            await this.notifications.deliverNow(officers, {
              type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.overdue', respectPreferences: false,
              subject: `Not ready: ${label}`,
              body: `The ${label} checklist for ${s.name} was due at ${hhmm(r.dueAt)} and hasn't been filled in.\n\nLive board: ${this.site}/portal/qa/board/${s.id}`,
            });
            sent++;
          }
        }
      }
    }
    return sent;
  }

  // ── reports after each service ──────────────────────────────────────────

  /** When a service's report goes out: 15 minutes after its last check is due (or after it ends). */
  private async reportDueAt(service: { kind: QaServiceKind; startsAt: Date; endsAt: Date }) {
    const lists = await this.checklistsFor(service.kind);
    let last = service.endsAt.getTime();
    for (const c of lists) for (const r of checklistRounds(c, service)) last = Math.max(last, r.dueAt.getTime());
    return new Date(last + 15 * MIN);
  }

  /** The plain-text report for a service: everything (QA and pastors), or one department's part. */
  async buildReport(serviceId: string, teamId: string | null = null, now = new Date()) {
    const b = await this.boardData(serviceId, now);
    const mine = (c: { teamId: string | null }) => teamId === null || c.teamId === teamId;
    const checks = b.checks.filter(mine);
    const fmt = (c: (typeof checks)[number]) => `${c.name}${c.round > 0 ? ` (check ${c.round + 1})` : ''}`;
    const lines: string[] = [];
    const section = (title: string, rows: typeof checks) => {
      if (!rows.length) return;
      const done = rows.filter((c) => ['done', 'verified', 'late'].includes(c.state));
      const onTime = rows.filter((c) => ['done', 'verified'].includes(c.state));
      lines.push(`${title}: ${done.length} of ${rows.length} done${onTime.length !== done.length ? ` (${onTime.length} on time)` : ''}.`);
      const late = rows.filter((c) => c.state === 'late');
      const missed = rows.filter((c) => c.state === 'overdue' || c.state === 'open' || c.state === 'upcoming');
      if (late.length) lines.push(`  Late: ${late.map((c) => `${fmt(c)} (${c.submittedAt ? hhmm(c.submittedAt) : ''})`).join(', ')}`);
      if (missed.length) lines.push(`  Not done: ${missed.map(fmt).join(', ')}`);
      const short = rows.filter((c) => c.failed > 0);
      if (short.length) lines.push(`  To follow up: ${short.map((c) => `${fmt(c)} ${c.failed}`).join(', ')}`);
    };
    const phase = (c: (typeof checks)[number]) => (c.anchor === 'END' ? 'after' : c.round > 0 || c.opensAt >= b.service.startsAt ? 'during' : 'before');
    section('Before the service', checks.filter((c) => phase(c) === 'before'));
    section('During the service', checks.filter((c) => phase(c) === 'during'));
    section('After the service', checks.filter((c) => phase(c) === 'after'));

    // Whole-service timing and the congregation's ratings (full report only).
    if (teamId === null) {
      const segs = await this.prisma.qaSegment.findMany({ where: { serviceId }, orderBy: { sortOrder: 'asc' } });
      const svcRow = await this.prisma.qaService.findUnique({ where: { id: serviceId }, select: { endedAt: true } });
      if (segs.some((x) => x.startedAt)) {
        const t = runningOrderTiming(b.service.startsAt, segs, svcRow?.endedAt ?? null);
        const late = (m: number | null) => (m === null ? 'not recorded' : m <= 0 ? 'on time' : `${m} min late`);
        lines.push('', `Timing: started ${late(t.startDelay)}; ${t.endOverrun === null ? 'end not recorded' : t.endOverrun <= 0 ? 'finished on time' : `finished ${t.endOverrun} min over`}.`);
        const over = t.segments.filter((x) => (x.overMinutes ?? 0) >= 5);
        if (over.length) lines.push(`  Ran over: ${over.map((x) => `${x.label} (+${x.overMinutes} min)`).join(', ')}`);
      }
      const fb = await this.prisma.qaFeedback.findMany({ where: { serviceId } });
      if (fb.length) {
        lines.push('', `Congregation feedback (${fb.length}): ${FEEDBACK_AREAS.map((a) => { const m = mean(fb.map((r) => r[a])); return m === null ? null : `${FEEDBACK_LABELS[a]} ${m}/5`; }).filter(Boolean).join(', ')}`);
        for (const c of fb.filter((r) => r.comment).slice(0, 5)) lines.push(`  "${c.comment}"`);
      }
    }

    const depts = b.arrivals.departments.filter((d) => teamId === null || d.teamId === teamId);
    if (depts.length && !isOnlineKind(b.service.kind)) {
      lines.push('', 'Punctuality (door check-in against call time):');
      for (const d of depts) lines.push(`  ${d.team}: ${d.onTime} on time, ${d.late} late, ${d.notArrived} of ${d.members} not checked in`);
    }

    const issues = await this.prisma.qaIssue.findMany({ where: { serviceId, ...(teamId === null ? {} : { teamId }) }, orderBy: { createdAt: 'asc' } });
    if (issues.length) {
      lines.push('', `Needs attention (${issues.length}):`);
      for (const i of issues) lines.push(`  - ${i.title}${i.note ? `: ${i.note}` : ''}${i.status === 'RESOLVED' ? ' (fixed)' : ''}`);
    }
    if (!lines.length) lines.push('No checklists for this service.');
    const readiness = teamId === null && b.summary.readinessPercent !== null ? ` · ${b.summary.readinessPercent}% ready on time` : '';
    return {
      subject: `Service report: ${b.service.name}, ${dayDate(b.service.startsAt)}${readiness}`,
      body: lines.join('\n'),
      issues: issues.length,
    };
  }

  /**
   * After each service: the full report to QA officers and Super Admins, and
   * each department's own report to its head (and position holders).
   */
  async sendReports(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const parishId = await this.ensureServices(now);
    const recent = await this.prisma.qaService.findMany({ where: { parishId, endsAt: { gte: new Date(now.getTime() - 12 * 60 * MIN), lte: now } } });
    let sent = 0;
    for (const s of recent) {
      const due = await this.reportDueAt(s);
      if (now < due || now.getTime() > due.getTime() + 6 * 60 * MIN) continue;
      if (!(await claim(`qa-report:${s.id}`))) continue;
      const lists = await this.checklistsFor(s.kind);
      if (!lists.length) continue;

      const full = await this.buildReport(s.id, null, now);
      const officers = await this.officerRecipients();
      const pastors = await this.notifications.superAdmins();
      const top = [...new Map([...officers, ...pastors].map((p) => [p.id, p])).values()];
      await this.notifications.deliverNow(top as never, {
        type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.report', respectPreferences: false,
        subject: full.subject,
        body: `${full.body}\n\nLive board: ${this.site}/portal/qa/board/${s.id}`,
      });
      sent++;

      for (const teamId of [...new Set(lists.map((c) => c.teamId).filter((t): t is string => Boolean(t)))]) {
        const leaders = (await this.teamLeaders(teamId)).filter((l) => !top.some((t) => t.id === l.id));
        if (!leaders.length) continue;
        const name = (await this.teamNames([teamId])).get(teamId) ?? 'Your department';
        const r = await this.buildReport(s.id, teamId, now);
        await this.notifications.deliverNow(leaders, {
          type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.report.team', respectPreferences: false,
          subject: `${name} report: ${s.name}, ${dayDate(s.startsAt)}`,
          body: `${r.body}\n\nThank you for serving. Your checklists: ${this.site}/portal/qa`,
        });
        sent++;
      }
    }
    return sent;
  }

  async teamLeaders(teamId: string) {
    const [hod, positions] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { teamId, isHod: true }, select: { personId: true } }),
      this.prisma.teamPositionHolder.findMany({ where: { position: { teamId } }, select: { personId: true } }),
    ]);
    const ids = [...new Set([...hod, ...positions].map((x) => x.personId))];
    return this.prisma.person.findMany({ where: { id: { in: ids }, NOT: { email: { endsWith: '@deleted.invalid' } } }, select: { id: true, email: true, firstName: true, lastName: true } });
  }

  async officerRecipients() {
    const ids = (await this.prisma.qaOfficer.findMany()).map((o) => o.personId);
    return this.prisma.person.findMany({ where: { id: { in: ids }, NOT: { email: { endsWith: '@deleted.invalid' } } }, select: { id: true, email: true, firstName: true, lastName: true } });
  }
}

/** The running orders every church started with (migration 20261230000000_qa_phase2). */
export const GENERAL_PROGRAMME: Partial<Record<QaServiceKind, { label: string; minutes: number }[]>> = {
  SUNDAY: [
    { label: 'Solemn service (prayer and Bible study)', minutes: 60 },
    { label: 'Praise and worship', minutes: 20 },
    { label: 'Welcome and announcements', minutes: 10 },
    { label: 'Testimonies and thanksgiving', minutes: 10 },
    { label: 'Offering', minutes: 10 },
    { label: 'Special song', minutes: 5 },
    { label: 'Sermon', minutes: 45 },
    { label: 'Altar call and prayer', minutes: 10 },
    { label: 'Closing and benediction', minutes: 10 },
  ],
  MIDWEEK: [
    { label: 'Opening prayer', minutes: 5 },
    { label: 'Worship', minutes: 10 },
    { label: 'Bible study', minutes: 30 },
    { label: 'Prayer', minutes: 10 },
    { label: 'Closing', minutes: 5 },
  ],
  NIGHT: [],
};

export function sameProgramme(a: { label: string; minutes: number }[], b: { label: string; minutes: number }[]): boolean {
  return a.length === b.length && a.every((x, i) => x.label === b[i].label && x.minutes === b[i].minutes);
}
