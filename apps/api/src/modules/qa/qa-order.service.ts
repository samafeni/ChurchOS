import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType, Prisma, QaServiceKind, WaConversationStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { waTemplateText } from '../communications/communications.service';
import { normalisePhone } from '../../common/validation/phone';
import { londonToUtc } from '../../common/time/london';
import { Actor, QaService } from './qa.service';
import { cleanParts, ensureSegments, KIND_NAMES, ORDER_KINDS, OrderPart, orderDate, orderText, planFor, timed, timeRange } from './qa-order';

const MIN = 60_000;
const DAY = 86400_000;
export const CHURCH = 'RCCG Carlisle Prayer Chapel';

// WhatsApp needs a mobile: UK landlines (01/02/03) are skipped.
const waMobile = (raw: string | null | undefined) => {
  const phone = normalisePhone(raw);
  return phone && !/^\+44[123]/.test(phone) ? phone : null;
};

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.replace(/\s+/g, ' ').trim();

type Segment = Prisma.QaSegmentGetPayload<object>;
const asPart = (s: Segment): OrderPart & { id: string } => ({
  id: s.id, section: s.section, label: s.label, minutes: s.plannedMinutes,
  roleLabel: s.roleLabel, leaderName: s.leaderName, leaderPersonId: s.leaderPersonId, leaderTeamId: s.leaderTeamId,
});

/**
 * Order of service: the usual order for Sundays, midweek and each named
 * special event; each service's own copy with who takes every part; and
 * sending it to everyone taking part (portal, email and WhatsApp), with
 * their own part marked.
 */
@Injectable()
export class QaOrderService {
  private readonly logger = new Logger(QaOrderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly qa: QaService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly whatsapp?: WhatsAppService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  private async parishId() {
    return (await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } })).parishId;
  }

  private get waSid(): string | undefined {
    const sid = this.config?.get<string>('twilio.waAnnouncementSid');
    return sid && /^HX[0-9a-f]{32}$/i.test(sid) ? sid : undefined;
  }

  get whatsappOn(): boolean {
    return Boolean(this.whatsapp?.isConfigured && this.waSid);
  }

  private async mustView(actor: Actor) {
    if (!(await this.qa.isOfficer(actor))) throw new ForbiddenException('Only the QA unit can see the order of service.');
  }

  private async mustEdit(actor: Actor) {
    if (!(await this.qa.canManageChecklists(actor))) throw new ForbiddenException('Only Super Admins and QA officers can change the order of service.');
  }

  /** Fills in names for people and departments picked by id, and drops ids that don't exist. */
  private async withNames(parts: OrderPart[]): Promise<OrderPart[]> {
    const pids = [...new Set(parts.map((p) => p.leaderPersonId).filter((x): x is string => Boolean(x)))];
    const tids = [...new Set(parts.map((p) => p.leaderTeamId).filter((x): x is string => Boolean(x)))];
    const [people, teams] = await Promise.all([
      pids.length ? this.prisma.person.findMany({ where: { id: { in: pids } }, select: { id: true, firstName: true, lastName: true } }) : [],
      tids.length ? this.prisma.ministryTeam.findMany({ where: { id: { in: tids } }, select: { id: true, name: true } }) : [],
    ]);
    const pn = new Map(people.map((p) => [p.id, fullName(p)]));
    const tn = new Map(teams.map((t) => [t.id, t.name.trim()]));
    return parts.map((p) => {
      const personId = p.leaderPersonId && pn.has(p.leaderPersonId) ? p.leaderPersonId : null;
      const teamId = !personId && p.leaderTeamId && tn.has(p.leaderTeamId) ? p.leaderTeamId : null;
      return { ...p, leaderPersonId: personId, leaderTeamId: teamId, leaderName: p.leaderName || (personId ? pn.get(personId)! : teamId ? tn.get(teamId)! : null) };
    });
  }

  // ── templates: the usual order for each kind and each named special event ──

  async templates(actor: Actor) {
    await this.mustView(actor);
    const [items, named] = await Promise.all([
      this.prisma.qaProgrammeItem.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.qaProgrammeTemplate.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } }),
    ]);
    const shape = (rows: typeof items) => rows.map((r) => ({ section: r.section, label: r.label, minutes: r.minutes, roleLabel: r.roleLabel, leaderName: r.leaderName, leaderPersonId: r.leaderPersonId, leaderTeamId: r.leaderTeamId }));
    return {
      canEdit: await this.qa.canManageChecklists(actor),
      templates: [
        ...ORDER_KINDS.map((k) => ({ key: k as string, name: KIND_NAMES[k], named: false, items: shape(items.filter((i) => i.kind === k && !i.templateId)) })),
        ...named.map((t) => ({ key: t.id, name: t.name, named: true, items: shape(items.filter((i) => i.templateId === t.id)) })),
      ],
    };
  }

  async createTemplate(actor: Actor, name: string) {
    await this.mustEdit(actor);
    const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!clean) throw new BadRequestException('Give the special event a name, for example Crossover Service.');
    const t = await this.prisma.qaProgrammeTemplate.create({ data: { parishId: await this.parishId(), name: clean } });
    return { key: t.id, name: t.name, named: true, items: [] };
  }

  async saveTemplate(actor: Actor, key: string, body: { name?: string; items?: unknown }) {
    await this.mustEdit(actor);
    const parts = cleanParts(body?.items);
    if (!parts) throw new BadRequestException('Give each part a name and a length from 1 to 300 minutes.');
    if (!parts.length) throw new BadRequestException('Add at least one part.');
    const items = await this.withNames(parts);
    const parishId = await this.parishId();
    let where: Prisma.QaProgrammeItemWhereInput;
    let base: { kind: QaServiceKind; templateId: string | null };
    if ((ORDER_KINDS as string[]).includes(key)) {
      where = { parishId, kind: key as QaServiceKind, templateId: null, active: true };
      base = { kind: key as QaServiceKind, templateId: null };
    } else {
      const t = await this.prisma.qaProgrammeTemplate.findFirst({ where: { id: key, active: true } });
      if (!t) throw new NotFoundException('Special event not found.');
      const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (name && name !== t.name) await this.prisma.qaProgrammeTemplate.update({ where: { id: t.id }, data: { name } });
      where = { templateId: t.id, active: true };
      base = { kind: 'EVENT', templateId: t.id };
    }
    await this.prisma.$transaction([
      this.prisma.qaProgrammeItem.updateMany({ where, data: { active: false } }),
      this.prisma.qaProgrammeItem.createMany({
        data: items.map((p, n) => ({ parishId, ...base, section: p.section ?? null, label: p.label, minutes: p.minutes, roleLabel: p.roleLabel ?? null, leaderName: p.leaderName ?? null, leaderPersonId: p.leaderPersonId ?? null, leaderTeamId: p.leaderTeamId ?? null, sortOrder: n })),
      }),
    ]);
    return { ok: true };
  }

  async deleteTemplate(actor: Actor, id: string) {
    await this.mustEdit(actor);
    const t = await this.prisma.qaProgrammeTemplate.findFirst({ where: { id, active: true } });
    if (!t) throw new NotFoundException('Special event not found.');
    await this.prisma.qaProgrammeTemplate.update({ where: { id }, data: { active: false } });
    return { ok: true };
  }

  // ── services ─────────────────────────────────────────────────────────

  /** Services from two weeks ago to two months ahead, for choosing one to plan. */
  async services(actor: Actor, now = new Date()) {
    await this.mustView(actor);
    const parishId = await this.qa.ensureServices(now);
    const rows = await this.prisma.qaService.findMany({
      where: { parishId, startsAt: { gte: new Date(now.getTime() - 14 * DAY), lte: new Date(now.getTime() + 62 * DAY) } },
      orderBy: { startsAt: 'asc' },
      include: { _count: { select: { segments: true } } },
    });
    const named = await this.prisma.qaProgrammeTemplate.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true } });
    return {
      canEdit: await this.qa.canManageChecklists(actor),
      services: rows.map((s) => ({ id: s.id, kind: s.kind, name: s.name, startsAt: s.startsAt, endsAt: s.endsAt, manual: s.manual, parts: s._count.segments, orderSentAt: s.orderSentAt })),
      specialEvents: named,
    };
  }

  /** Adds a special event by hand (name, day, time, length), optionally from a named template. */
  async createEvent(actor: Actor, body: { name?: string; date?: string; time?: string; minutes?: number; templateId?: string | null }) {
    await this.mustEdit(actor);
    const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!name) throw new BadRequestException('Give the event a name.');
    const { startsAt, endsAt } = this.when(body);
    const templateId = body?.templateId ? (await this.prisma.qaProgrammeTemplate.findFirst({ where: { id: body.templateId, active: true } }))?.id ?? null : null;
    try {
      const s = await this.prisma.qaService.create({ data: { parishId: await this.parishId(), kind: 'EVENT', name, startsAt, endsAt, manual: true, orderTemplateId: templateId } });
      return { id: s.id };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new BadRequestException('There is already a special event starting at that time.');
      throw e;
    }
  }

  private when(body: { date?: string; time?: string; minutes?: number }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body?.date ?? ''))) throw new BadRequestException('Choose the day.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body?.time ?? ''))) throw new BadRequestException('Choose the start time.');
    const minutes = Math.round(Number(body?.minutes ?? 120));
    if (!Number.isFinite(minutes) || minutes < 10 || minutes > 24 * 60) throw new BadRequestException('The event should last between 10 minutes and 24 hours.');
    const startsAt = londonToUtc(body.date!, body.time!);
    return { startsAt, endsAt: new Date(startsAt.getTime() + minutes * MIN) };
  }

  async deleteEvent(actor: Actor, id: string) {
    await this.mustEdit(actor);
    const s = await this.prisma.qaService.findUnique({ where: { id }, include: { _count: { select: { runs: true } } } });
    if (!s) throw new NotFoundException('Event not found.');
    if (!s.manual) throw new BadRequestException('Only special events added here can be removed. Regular services and published events stay.');
    if (s._count.runs) throw new BadRequestException('Checks have already been filled in for this event, so it is kept for the records.');
    await this.prisma.qaService.delete({ where: { id } });
    return { ok: true };
  }

  /** Who is in a service's order of service: each person and the parts they take. */
  private async participants(service: { coordinatorPersonId: string | null }, parts: (OrderPart & { id: string })[]) {
    const byPerson = new Map<string, { partIds: Set<string>; coordinator: boolean }>();
    const add = (id: string, partId: string | null) => {
      const e = byPerson.get(id) ?? { partIds: new Set<string>(), coordinator: false };
      if (partId) e.partIds.add(partId);
      else e.coordinator = true;
      byPerson.set(id, e);
    };
    const teamIds = [...new Set(parts.map((p) => p.leaderTeamId).filter((x): x is string => Boolean(x)))];
    const members = teamIds.length ? await this.prisma.teamMembership.findMany({ where: { teamId: { in: teamIds } }, select: { teamId: true, personId: true } }) : [];
    for (const p of parts) {
      if (p.leaderPersonId) add(p.leaderPersonId, p.id);
      if (p.leaderTeamId) for (const m of members.filter((x) => x.teamId === p.leaderTeamId)) add(m.personId, p.id);
    }
    if (service.coordinatorPersonId) add(service.coordinatorPersonId, null);
    const people = byPerson.size
      ? await this.prisma.person.findMany({
          where: { id: { in: [...byPerson.keys()] }, NOT: { email: { endsWith: '@deleted.invalid' } } },
          select: { id: true, email: true, firstName: true, lastName: true, phone: true, notificationPreferences: true },
        })
      : [];
    return people.map((p) => ({ person: p, ...byPerson.get(p.id)! })).sort((a, b) => fullName(a.person).localeCompare(fullName(b.person)));
  }

  private async load(serviceId: string) {
    const service = await this.prisma.qaService.findUnique({ where: { id: serviceId } });
    if (!service) throw new NotFoundException('Service not found.');
    const segments = await ensureSegments(this.prisma, service);
    return { service, parts: segments.map(asPart), segments };
  }

  /**
   * One service's order of service. QA officers see and edit it; anyone
   * taking part can see it with their own part marked.
   */
  async order(actor: Actor, serviceId: string) {
    const officer = await this.qa.isOfficer(actor);
    const { service, parts, segments } = await this.load(serviceId);
    const people = await this.participants(service, parts);
    const me = people.find((p) => p.person.id === actor.sub);
    if (!officer && !me) throw new ForbiddenException('Only the QA unit and the people taking part can see this order of service.');
    const mine = new Set(me?.partIds ?? []);
    const named = await this.prisma.qaProgrammeTemplate.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true } });
    const view = { church: CHURCH, name: service.name, startsAt: service.startsAt, coordinatorName: service.coordinatorName, parts };
    return {
      officer,
      canEdit: officer && (await this.qa.canManageChecklists(actor)),
      service: {
        id: service.id, kind: service.kind, name: service.name, startsAt: service.startsAt, endsAt: service.endsAt, manual: service.manual,
        coordinatorPersonId: service.coordinatorPersonId, coordinatorName: service.coordinatorName, orderTemplateId: service.orderTemplateId, orderSentAt: service.orderSentAt,
      },
      parts: timed(service.startsAt, parts).map((p, i) => ({ ...p, started: Boolean(segments[i].startedAt), mine: mine.has(p.id) })),
      // For the church WhatsApp group: nobody's part marked.
      text: orderText(view),
      people: officer ? people.map((p) => ({ id: p.person.id, name: fullName(p.person), parts: p.partIds.size, coordinator: p.coordinator, email: Boolean(p.person.email), whatsapp: Boolean(waMobile(p.person.phone)) })) : [],
      whatsappOn: this.whatsappOn,
      specialEvents: officer ? named : [],
    };
  }

  /** Saves a service's own order of service (and, for a special event added here, its name and time). */
  async saveOrder(actor: Actor, serviceId: string, body: { name?: string; date?: string; time?: string; minutes?: number; coordinatorPersonId?: string | null; coordinatorName?: string | null; parts?: unknown }) {
    await this.mustEdit(actor);
    const { service, segments } = await this.load(serviceId);
    const cleaned = cleanParts(body?.parts);
    if (!cleaned) throw new BadRequestException('Give each part a name and a length from 1 to 300 minutes.');
    const parts = await this.withNames(cleaned);
    const keep = new Set(parts.map((p) => p.id).filter(Boolean));
    if (segments.some((s) => s.startedAt && !keep.has(s.id))) throw new BadRequestException("A part that has already started in the running order can't be removed.");

    const data: Prisma.QaServiceUpdateInput = {};
    if (service.manual) {
      const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (name) data.name = name;
      if (body?.date || body?.time) Object.assign(data, this.when(body));
    }
    let coordinatorPersonId = typeof body?.coordinatorPersonId === 'string' && body.coordinatorPersonId ? body.coordinatorPersonId : null;
    let coordinatorName = typeof body?.coordinatorName === 'string' ? body.coordinatorName.replace(/\s+/g, ' ').trim().slice(0, 120) || null : null;
    if (coordinatorPersonId) {
      const p = await this.prisma.person.findUnique({ where: { id: coordinatorPersonId }, select: { firstName: true, lastName: true } });
      if (!p) coordinatorPersonId = null;
      else coordinatorName = coordinatorName || fullName(p);
    }
    data.coordinatorPersonId = coordinatorPersonId;
    data.coordinatorName = coordinatorName;

    const ops: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.qaSegment.deleteMany({ where: { serviceId, id: { notIn: [...keep] as string[] } } }),
    ];
    parts.forEach((p, n) => {
      const fields = { section: p.section ?? null, label: p.label, plannedMinutes: p.minutes, roleLabel: p.roleLabel ?? null, leaderName: p.leaderName ?? null, leaderPersonId: p.leaderPersonId ?? null, leaderTeamId: p.leaderTeamId ?? null, sortOrder: n };
      if (p.id && segments.some((s) => s.id === p.id)) ops.push(this.prisma.qaSegment.update({ where: { id: p.id }, data: fields }));
      else ops.push(this.prisma.qaSegment.create({ data: { serviceId, ...fields } }));
    });
    try {
      await this.prisma.$transaction([...ops, this.prisma.qaService.update({ where: { id: serviceId }, data })]);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new BadRequestException('There is already a special event starting at that time.');
      throw e;
    }
    return this.order(actor, serviceId);
  }

  /** Starts a service's order again from a template (a named special event, or the usual order for a kind). */
  async applyTemplate(actor: Actor, serviceId: string, key: string) {
    await this.mustEdit(actor);
    const { service, segments } = await this.load(serviceId);
    if (segments.some((s) => s.startedAt)) throw new BadRequestException('The running order has already started, so the template can no longer be changed.');
    let plan: { kind: QaServiceKind; templateId: string | null };
    if ((ORDER_KINDS as string[]).includes(key)) plan = { kind: key as QaServiceKind, templateId: null };
    else {
      const t = await this.prisma.qaProgrammeTemplate.findFirst({ where: { id: key, active: true } });
      if (!t) throw new NotFoundException('Special event not found.');
      plan = { kind: 'EVENT', templateId: t.id };
    }
    const items = await planFor(this.prisma, plan);
    await this.prisma.$transaction([
      this.prisma.qaSegment.deleteMany({ where: { serviceId } }),
      this.prisma.qaSegment.createMany({
        data: items.map((p, n) => ({ serviceId, section: p.section, label: p.label, plannedMinutes: p.minutes, roleLabel: p.roleLabel, leaderName: p.leaderName, leaderPersonId: p.leaderPersonId, leaderTeamId: p.leaderTeamId, sortOrder: n })),
      }),
      this.prisma.qaService.update({ where: { id: service.id }, data: { orderTemplateId: plan.templateId } }),
    ]);
    return this.order(actor, serviceId);
  }

  /** A person's own message: their part(s) first, then the full order with theirs marked. */
  static personalMessage(o: { name: string; startsAt: Date; coordinatorName: string | null; parts: (OrderPart & { id: string })[] }, who: { partIds: Set<string>; coordinator: boolean }, link: string) {
    const parts = timed(o.startsAt, o.parts);
    const mineParts = parts.filter((p) => who.partIds.has(p.id));
    const date = orderDate(o.startsAt);
    const list = mineParts.map((p) => `${p.label}, ${timeRange(p)} (${p.minutes} min)${p.section ? ` · ${p.section}` : ''}`);
    const subject = mineParts.length
      ? `Your part in ${o.name}, ${date}: ${mineParts[0].label}${mineParts.length > 1 ? ` and ${mineParts.length - 1} more` : ''}`
      : `Order of service: ${o.name}, ${date}`;
    const body = [
      mineParts.length ? `You're taking part in ${o.name} on ${date}.` : `You're the programme coordinator for ${o.name} on ${date}.`,
      '',
      ...(mineParts.length ? ['Your part:', ...list.map((l) => `➡️ ${l}`), ''] : []),
      `The full order of service${mineParts.length ? ' (your part is marked ➡️)' : ''}:`,
      '',
      orderText({ church: CHURCH, ...o }, (p) => who.partIds.has(p.id!)).replace(/\*/g, ''),
      '',
      `${o.coordinatorName && !who.coordinator ? `If you can't make it or need to change anything, please let ${o.coordinatorName} know as soon as possible.\n\n` : ''}See it online: ${link}`,
    ].join('\n');
    const whatsapp = mineParts.length
      ? `${o.name}, ${date}. Your part: ${list.join('; ')}. Full order of service: ${link}`
      : `${o.name}, ${date}. You're the programme coordinator. Full order of service: ${link}`;
    return { subject, body, whatsapp };
  }

  /** Sends each person taking part their message by portal (with app alert), email and WhatsApp. */
  async send(actor: Actor, serviceId: string) {
    await this.mustEdit(actor);
    const { service, parts } = await this.load(serviceId);
    if (!parts.length) throw new BadRequestException('Add the parts of the service first.');
    const people = await this.participants(service, parts);
    if (!people.length) throw new BadRequestException('Nobody is linked to a part yet. Pick a person or a department for the parts first.');
    const link = `${this.qa.site}/portal/qa/order/${service.id}`;
    const stopped = this.whatsappOn
      ? new Set((await this.prisma.waConversation.findMany({ where: { status: WaConversationStatus.OPTED_OUT }, select: { phone: true } })).map((c) => c.phone))
      : new Set<string>();
    const counts = { people: people.length, portal: 0, email: 0, whatsapp: 0 };
    const noContact: string[] = [];
    for (const p of people) {
      const m = QaOrderService.personalMessage({ name: service.name, startsAt: service.startsAt, coordinatorName: service.coordinatorName, parts }, p, link);
      const r = await this.notifications.deliverNow([p.person], { type: NotificationType.ANNOUNCEMENT, templateKey: 'qa.order', respectPreferences: false, subject: m.subject, body: m.body });
      counts.portal += r.portal;
      counts.email += r.email;
      const phone = waMobile(p.person.phone);
      let wa = false;
      if (this.whatsappOn && phone && !stopped.has(phone)) {
        wa = await this.whatsapp!.sendTemplate(phone, this.waSid!, { '1': p.person.firstName?.trim() || 'friend', '2': waTemplateText('Order of service', m.whatsapp) }).catch(() => false);
        if (wa) counts.whatsapp++;
      }
      if (!r.email && !wa) noContact.push(fullName(p.person));
    }
    await this.prisma.qaService.update({ where: { id: serviceId }, data: { orderSentAt: new Date() } });
    await this.prisma.auditLog.create({ data: { parishId: service.parishId, actorPersonId: actor.sub, action: 'qa.order.send', entityType: 'QaService', entityId: serviceId, afterJson: counts } }).catch(() => undefined);
    this.logger.log(`Order of service for ${service.name} sent to ${counts.people} people`);
    return { ...counts, whatsappOn: this.whatsappOn, noContact };
  }

  // ── picking people and departments ─────────────────────────────────────

  async people(actor: Actor, q: string) {
    await this.mustView(actor);
    const words = String(q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 3);
    if (!words.length || words.join('').length < 2) return [];
    const rows = await this.prisma.person.findMany({
      where: {
        AND: words.map((w) => ({ OR: [{ firstName: { contains: w, mode: 'insensitive' as const } }, { lastName: { contains: w, mode: 'insensitive' as const } }] })),
        NOT: { email: { endsWith: '@deleted.invalid' } },
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 10,
    });
    return rows.map((p) => ({ id: p.id, name: fullName(p) }));
  }

  async teams(actor: Actor) {
    await this.mustView(actor);
    const rows = await this.prisma.ministryTeam.findMany({ select: { id: true, name: true, kind: true }, orderBy: { name: 'asc' } });
    return rows.map((t) => ({ id: t.id, name: t.name.trim(), kind: t.kind }));
  }
}
