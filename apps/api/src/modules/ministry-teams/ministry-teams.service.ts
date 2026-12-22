import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SmsService } from '../mail/sms.service';
import { FellowshipRule, GroupKind, NotificationType } from '@prisma/client';

const PERSON_CARD = { id: true, firstName: true, lastName: true, photoUrl: true } as const;
const TEAM_INCLUDE = {
  memberships: { include: { person: { select: PERSON_CARD } }, orderBy: { joinedAt: 'asc' } },
  units: { orderBy: { name: 'asc' } },
  overseers: { include: { person: { select: PERSON_CARD } }, orderBy: { since: 'asc' } },
} as const;

export const STAFF_ROLES = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'] as const;
export function isStaff(roles: string[]): boolean {
  return STAFF_ROLES.some((r) => roles.includes(r));
}

/** Age in whole years on `now` (UTC dates). */
export function ageOn(dob: Date, now: Date): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/**
 * Who belongs in an automatic fellowship. Men's and Good Women: 18 and over
 * (an adult with no date of birth counts as an adult). Youth: 13–25, which
 * needs a date of birth, so a 22-year-old man is in Youth and Men's.
 */
export function fitsFellowship(rule: FellowshipRule, p: { gender: string; dateOfBirth: Date | null }, now: Date): boolean {
  const age = p.dateOfBirth ? ageOn(p.dateOfBirth, now) : null;
  if (rule === FellowshipRule.YOUTH) return age !== null && age >= 13 && age <= 25;
  const adult = age === null || age >= 18;
  if (rule === FellowshipRule.MEN) return adult && p.gender === 'MALE';
  return adult && p.gender === 'FEMALE';
}

type TeamWithMembers = {
  id: string;
  name: string;
  kind: GroupKind;
  autoRule: FellowshipRule | null;
  description: string | null;
  memberships: { personId: string; isHod: boolean; unitId: string | null; isUnitLeader: boolean; autoPlaced: boolean; person: unknown }[];
  units: { id: string; name: string }[];
  overseers: { personId: string; person: unknown }[];
};

function headLabel(kind: GroupKind) {
  return kind === GroupKind.FELLOWSHIP ? 'Head of Fellowship' : 'Head of Department';
}

function toTeamView(team: TeamWithMembers, me: { isHod: boolean; handoverUntil?: Date | null }) {
  const hod = team.memberships.find((m) => m.isHod);
  return {
    id: team.id,
    name: team.name,
    kind: team.kind,
    autoRule: team.autoRule,
    description: team.description,
    headLabel: headLabel(team.kind),
    isHod: me.isHod,
    // Former head during their 7-day view-only handover.
    handoverUntil: me.handoverUntil && me.handoverUntil > new Date() ? me.handoverUntil : null,
    hod: (hod?.person as { id: string } | undefined) ?? null,
    ministersInCharge: team.overseers.map((o) => o.person),
    memberCount: team.memberships.length,
    units: team.units.map((u) => ({ id: u.id, name: u.name })),
    members: team.memberships.map((m) => m.person),
  };
}

@Injectable()
export class MinistryTeamsService {
  private readonly logger = new Logger(MinistryTeamsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly notifications: NotificationsService,
  ) {}

  private static readonly PERSON = { id: true, email: true, firstName: true, lastName: true } as const;

  // Departments and fellowships a member belongs to; staff see every group.
  async findTeamsFor(personId: string, staff: boolean) {
    if (staff) {
      const teams = await this.prisma.ministryTeam.findMany({ include: TEAM_INCLUDE, orderBy: [{ kind: 'desc' }, { createdAt: 'asc' }] });
      return teams.map((team) => {
        const mine = team.memberships.find((m) => m.personId === personId);
        return { ...toTeamView(team, { isHod: mine?.isHod ?? false }), isOverseer: team.overseers.some((o) => o.personId === personId), myUnit: mine?.unitId ? team.units.find((u) => u.id === mine.unitId)?.name ?? null : null, isUnitLeader: mine?.isUnitLeader ?? false };
      });
    }
    const [memberships, overseen] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { personId }, include: { team: { include: TEAM_INCLUDE } } }),
      this.prisma.teamOverseer.findMany({ where: { personId }, include: { team: { include: TEAM_INCLUDE } } }),
    ]);
    const memberTeamIds = new Set(memberships.map((m) => m.teamId));
    const overseenIds = new Set(overseen.map((o) => o.teamId));
    const oversight = overseen
      .filter((o) => !memberTeamIds.has(o.teamId))
      .map((o) => ({ ...toTeamView(o.team, { isHod: false }), myUnit: null, isUnitLeader: false, isOverseer: true }));
    return [
      ...oversight,
      ...memberships
      .sort((a, b) => (a.team.kind === b.team.kind ? a.team.name.localeCompare(b.team.name) : a.team.kind === GroupKind.FELLOWSHIP ? -1 : 1))
      .map((m) => ({
        ...toTeamView(m.team, { isHod: m.isHod, handoverUntil: m.hodHandoverExpiresAt }),
        myUnit: m.unitId ? m.team.units.find((u) => u.id === m.unitId)?.name ?? null : null,
        isUnitLeader: m.isUnitLeader,
        isOverseer: overseenIds.has(m.teamId),
      })),
    ];
  }

  /** What this person may do in this group. */
  async access(teamId: string, personId: string, roles: string[]) {
    const [membership, overseer] = await Promise.all([
      this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId } } }),
      this.prisma.teamOverseer.findUnique({ where: { teamId_personId: { teamId, personId } } }),
    ]);
    const staff = isStaff(roles);
    const isHod = !!membership?.isHod;
    const isOverseer = !!overseer;
    return {
      membership,
      staff,
      isHod,
      isOverseer,
      canManage: staff || isOverseer || isHod,
      // The group's Minister in Charge appoints its head, as church admins can.
      canAppointHead: staff || isOverseer,
      ledUnitId: membership?.isUnitLeader ? membership.unitId : null,
    };
  }

  private async assertManage(teamId: string, personId: string, roles: string[]) {
    const a = await this.access(teamId, personId, roles);
    if (!a.canManage) throw new ForbiddenException('Only the head of this group or church admins can do that.');
    return a;
  }

  async findByIdFor(teamId: string, personId: string, roles: string[] | boolean) {
    const roleList = Array.isArray(roles) ? roles : roles ? ['ADMIN'] : [];
    const a = await this.access(teamId, personId, roleList);
    if (!a.membership && !a.staff && !a.isOverseer) throw new ForbiddenException('Not a member of this group');

    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE });
    if (!team) throw new NotFoundException('Group not found');

    // Contact details only for the head and church admins (UK GDPR: their own group only).
    const contacts = a.canManage
      ? new Map(
          (await this.prisma.person.findMany({ where: { id: { in: team.memberships.map((m) => m.personId) } }, select: { id: true, email: true, phone: true } })).map((p) => [
            p.id,
            { email: p.email.endsWith('@deleted.invalid') ? null : p.email, phone: p.phone },
          ]),
        )
      : null;

    const view = toTeamView(team, { isHod: a.isHod, handoverUntil: a.membership?.hodHandoverExpiresAt ?? null });
    const activity = a.canManage
      ? await this.prisma.teamActivity.findMany({ where: { teamId }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, summary: true, createdAt: true } })
      : [];
    return {
      ...view,
      smsEnabled: this.notifications.smsEnabled,
      isOverseer: a.isOverseer,
      canAssignMinister: a.staff,
      activity,
      canManage: a.canManage,
      canAppointHead: a.canAppointHead,
      ledUnitId: a.ledUnitId,
      myUnitId: a.membership?.unitId ?? null,
      units: team.units.map((u) => ({
        id: u.id,
        name: u.name,
        leaders: team.memberships.filter((m) => m.unitId === u.id && m.isUnitLeader).map((m) => m.person),
        memberCount: team.memberships.filter((m) => m.unitId === u.id).length,
      })),
      members: team.memberships.map((m) => ({
        ...(m.person as object),
        isHod: m.isHod,
        unitId: m.unitId,
        isUnitLeader: m.isUnitLeader,
        autoPlaced: m.autoPlaced,
        ...(contacts ? contacts.get(m.personId) ?? {} : {}),
      })),
    };
  }

  async create(name: string, kind: GroupKind = GroupKind.DEPARTMENT, description?: string) {
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please give the group a name.');
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.ministryTeam.create({ data: { parishId, name: clean, kind, description: description?.trim() || null } });
  }

  async update(teamId: string, data: { name?: string; description?: string }) {
    return this.prisma.ministryTeam.update({
      where: { id: teamId },
      data: { name: data.name?.trim() || undefined, description: data.description === undefined ? undefined : data.description.trim() || null },
    });
  }

  /** Record what happened, for the group's Minister in Charge and head. */
  private async log(teamId: string, actorId: string | null | undefined, summary: string) {
    try {
      const actor = actorId ? await this.prisma.person.findUnique({ where: { id: actorId }, select: { firstName: true, lastName: true } }) : null;
      await this.prisma.teamActivity.create({ data: { teamId, actorId: actorId ?? null, summary: actor ? `${actor.firstName} ${actor.lastName} ${summary}` : summary } });
    } catch (err) {
      this.logger.warn(`Activity log failed: ${(err as Error).message}`);
    }
  }

  private async nameOf(personId: string) {
    const p = await this.prisma.person.findUnique({ where: { id: personId }, select: { firstName: true, lastName: true } });
    return p ? `${p.firstName} ${p.lastName}` : 'someone';
  }

  // ---- Minister in Charge -------------------------------------------------

  /** Church admins make someone Minister in Charge of a group (they can oversee several). */
  async addOverseer(teamId: string, personId: string, actorId: string) {
    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Group not found');
    const exists = await this.prisma.teamOverseer.findUnique({ where: { teamId_personId: { teamId, personId } } });
    if (exists) return exists;
    const row = await this.prisma.teamOverseer.create({ data: { teamId, personId } });
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: MinistryTeamsService.PERSON });
    await this.log(teamId, actorId, `made ${person.firstName} ${person.lastName} Minister in Charge`);
    this.notifications.deliver([person], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You are now Minister in Charge of ${team.name}`,
      body: `You now oversee ${team.name}. You can see its members, units and recent activity, appoint its ${headLabel(team.kind).toLowerCase()} and message the group in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.minister-in-charge',
      respectPreferences: false,
    });
    return row;
  }

  async removeOverseer(teamId: string, personId: string, actorId: string) {
    await this.prisma.teamOverseer.deleteMany({ where: { teamId, personId } });
    await this.log(teamId, actorId, `removed ${await this.nameOf(personId)} as Minister in Charge`);
  }

  // ---- Units --------------------------------------------------------------

  async addUnit(teamId: string, name: string, personId: string, roles: string[]) {
    await this.assertManage(teamId, personId, roles);
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please give the unit a name.');
    const exists = await this.prisma.teamUnit.findUnique({ where: { teamId_name: { teamId, name: clean } } });
    if (exists) throw new ConflictException('There is already a unit with that name.');
    const unit = await this.prisma.teamUnit.create({ data: { teamId, name: clean } });
    await this.log(teamId, personId, `added the ${clean} unit`);
    return unit;
  }

  async renameUnit(teamId: string, unitId: string, name: string, personId: string, roles: string[]) {
    await this.assertManage(teamId, personId, roles);
    const old = await this.unitOrThrow(teamId, unitId);
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please give the unit a name.');
    const unit = await this.prisma.teamUnit.update({ where: { id: unitId }, data: { name: clean } });
    await this.log(teamId, personId, `renamed the ${old.name} unit to ${clean}`);
    return unit;
  }

  // Members of a removed unit stay in the group, just without a unit.
  async removeUnit(teamId: string, unitId: string, personId: string, roles: string[]) {
    await this.assertManage(teamId, personId, roles);
    const unit = await this.unitOrThrow(teamId, unitId);
    await this.log(teamId, personId, `removed the ${unit.name} unit`);
    await this.prisma.$transaction([
      this.prisma.teamMembership.updateMany({ where: { teamId, unitId }, data: { unitId: null, isUnitLeader: false } }),
      this.prisma.teamUnit.delete({ where: { id: unitId } }),
    ]);
  }

  private async unitOrThrow(teamId: string, unitId: string) {
    const unit = await this.prisma.teamUnit.findFirst({ where: { id: unitId, teamId } });
    if (!unit) throw new NotFoundException('Unit not found');
    return unit;
  }

  /** Put a member in a unit (or none) and make them its leader or not. */
  async setPlacement(teamId: string, memberId: string, dto: { unitId?: string | null; isUnitLeader?: boolean }, personId: string, roles: string[]) {
    await this.assertManage(teamId, personId, roles);
    const m = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId: memberId } } });
    if (!m) throw new NotFoundException('Not a member of this group');
    const unitId = dto.unitId === undefined ? m.unitId : dto.unitId;
    if (unitId) await this.unitOrThrow(teamId, unitId);
    const isUnitLeader = unitId ? (dto.isUnitLeader ?? (unitId === m.unitId ? m.isUnitLeader : false)) : false;
    const updated = await this.prisma.teamMembership.update({ where: { id: m.id }, data: { unitId, isUnitLeader } });
    if (unitId !== m.unitId || isUnitLeader !== m.isUnitLeader) {
      const who = await this.nameOf(memberId);
      const unitName = unitId ? (await this.prisma.teamUnit.findUnique({ where: { id: unitId } }))?.name : null;
      const what = isUnitLeader && !m.isUnitLeader
        ? `made ${who} leader of ${unitName}`
        : !isUnitLeader && m.isUnitLeader && unitId === m.unitId
          ? `removed ${who} as leader of ${unitName}`
          : unitName ? `moved ${who} to ${unitName}` : `took ${who} out of their unit`;
      await this.log(teamId, personId, what);
    }

    if (isUnitLeader && !m.isUnitLeader && unitId) {
      const [team, unit, person] = await Promise.all([
        this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } }),
        this.prisma.teamUnit.findUniqueOrThrow({ where: { id: unitId } }),
        this.prisma.person.findUniqueOrThrow({ where: { id: memberId }, select: MinistryTeamsService.PERSON }),
      ]);
      this.notifications.deliver([person], {
        type: NotificationType.ANNOUNCEMENT,
        subject: `You now lead the ${unit.name} unit`,
        body: `You are now the unit leader for ${unit.name} in ${team.name}. You can message your unit and take its attendance in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.unit-leader',
        respectPreferences: false,
      });
    }
    return updated;
  }

  // "HOD notified (no approval needed)" (§11.5): the new member gets a
  // welcome and the head of department is told (email + portal).
  async addMember(teamId: string, personId: string, actor?: { id: string; roles: string[] }, unitId?: string) {
    if (actor) await this.assertManage(teamId, actor.id, actor.roles);
    if (unitId) await this.unitOrThrow(teamId, unitId);
    // Added by hand: a past removal from an automatic fellowship no longer applies.
    await this.prisma.teamExclusion.deleteMany({ where: { teamId, personId } });
    const existing = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId } } });
    const membership = await this.prisma.teamMembership.upsert({
      where: { teamId_personId: { teamId, personId } },
      update: { autoPlaced: false, ...(unitId ? { unitId } : {}) },
      create: { teamId, personId, unitId: unitId ?? null },
    });
    if (!existing) await this.log(teamId, actor?.id, `added ${await this.nameOf(personId)}`);
    if (!existing) {
      const team = await this.prisma.ministryTeam.findUniqueOrThrow({
        where: { id: teamId },
        include: { memberships: { where: { isHod: true }, include: { person: { select: MinistryTeamsService.PERSON } } } },
      });
      const member = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: MinistryTeamsService.PERSON });
      const hod = team.memberships[0]?.person;
      this.notifications.deliver([member], {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Welcome to ${team.name}`,
        body: `You've been added to ${team.name}.${team.kind === GroupKind.DEPARTMENT ? ' Thank you for serving!' : ''}${hod ? ` Your ${headLabel(team.kind).toLowerCase()} is ${hod.firstName} ${hod.lastName}.` : ''}\n\nSee it in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.member-welcome',
        respectPreferences: false,
      });
      if (hod && hod.id !== member.id) {
        this.notifications.deliver([hod], {
          type: NotificationType.ANNOUNCEMENT,
          subject: `New member in ${team.name}`,
          body: `${member.firstName} ${member.lastName} has joined ${team.name}.`,
          templateKey: 'team.hod-new-member',
          respectPreferences: false,
        });
      }
    }
    return membership;
  }

  async removeMember(teamId: string, personId: string, actor?: { id: string; roles: string[] }) {
    if (actor) await this.assertManage(teamId, actor.id, actor.roles);
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const removed = await this.prisma.teamMembership.deleteMany({ where: { teamId, personId } });
    if (removed.count) await this.log(teamId, actor?.id, `removed ${await this.nameOf(personId)}`);
    // Taken out of an automatic fellowship: keep them out of later updates.
    if (team.autoRule) {
      await this.prisma.teamExclusion.upsert({ where: { teamId_personId: { teamId, personId } }, update: {}, create: { teamId, personId } });
    }
  }

  // "New HOD immediate access, old HOD 7-day read-only then removed"
  // (§11.5) — the read-only-then-removed enforcement needs a scheduled job
  // (Phase 13); this records the handover window so that job has something
  // to act on once it exists.
  async changeHod(teamId: string, newHodPersonId: string, actor?: { id: string; roles: string[] }) {
    if (actor) {
      const a = await this.access(teamId, actor.id, actor.roles);
      if (!a.canAppointHead) throw new ForbiddenException('Only church admins or the Minister in Charge can appoint the head.');
    }
    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const outgoing = await this.prisma.teamMembership.findMany({
      where: { teamId, isHod: true, NOT: { personId: newHodPersonId } },
      include: { person: { select: MinistryTeamsService.PERSON } },
    });

    await this.prisma.$transaction([
      this.prisma.teamMembership.updateMany({
        where: { teamId, isHod: true },
        data: { isHod: false, hodHandoverExpiresAt: sevenDaysFromNow },
      }),
      this.prisma.teamMembership.upsert({
        where: { teamId_personId: { teamId, personId: newHodPersonId } },
        update: { isHod: true, hodSince: new Date(), hodHandoverExpiresAt: null },
        create: { teamId, personId: newHodPersonId, isHod: true, hodSince: new Date() },
      }),
    ]);

    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const hod = await this.prisma.person.findUniqueOrThrow({ where: { id: newHodPersonId }, select: MinistryTeamsService.PERSON });
    await this.log(teamId, actor?.id, `made ${hod.firstName} ${hod.lastName} ${headLabel(team.kind)}`);
    if (outgoing.length) {
      const until = sevenDaysFromNow.toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' });
      this.notifications.deliver(outgoing.map((m) => m.person), {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Thank you for leading ${team.name}`,
        body: `Thank you for serving as ${headLabel(team.kind).toLowerCase()} for ${team.name}. ${hod.firstName} ${hod.lastName} now leads it.\n\nYou can still view it for handover until ${until}: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.hod-handover',
        respectPreferences: false,
      });
    }
    this.notifications.deliver([hod], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You now lead ${team.name}`,
      body: `You are now ${headLabel(team.kind).toLowerCase()} for ${team.name}. You can add members, set up units and appoint unit leaders in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.new-hod',
      respectPreferences: false,
    });

    return this.findByIdFor(teamId, newHodPersonId, ['ADMIN']);
  }

    /** People a head can add: name and member number only, no contact details. */
  async candidates(teamId: string, q: string, personId: string, roles: string[], includeMembers = false) {
    await this.assertManage(teamId, personId, roles);
    const term = (q ?? '').trim();
    if (term.length < 2) return [];
    const words = term.split(/\s+/).slice(0, 3);
    const people = await this.prisma.person.findMany({
      where: {
        NOT: [{ email: { endsWith: '@deleted.invalid' } }, ...(includeMembers ? [] : [{ teamMemberships: { some: { teamId } } }])],
        AND: words.map((w) => ({ OR: [{ firstName: { contains: w, mode: 'insensitive' as const } }, { lastName: { contains: w, mode: 'insensitive' as const } }, { memberNumber: { contains: w, mode: 'insensitive' as const } }] })),
      },
      select: { id: true, firstName: true, lastName: true, photoUrl: true, memberNumber: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 8,
    });
    return people;
  }

  // ---- Messages -----------------------------------------------------------

  /** Head/admins: whole group or one unit. Unit leaders: their own unit only. */
  async message(teamId: string, dto: { subject: string; body: string; unitId?: string; sms?: boolean }, personId: string, roles: string[]) {
    const subject = dto.subject?.trim();
    const body = dto.body?.trim();
    if (!subject || !body) throw new BadRequestException('Please write a subject and a message.');
    const a = await this.access(teamId, personId, roles);
    const unitId = dto.unitId || null;
    if (!a.canManage) {
      if (!a.ledUnitId || unitId !== a.ledUnitId) throw new ForbiddenException('You can only message the unit you lead.');
    }
    if (unitId) await this.unitOrThrow(teamId, unitId);
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const unit = unitId ? await this.prisma.teamUnit.findUniqueOrThrow({ where: { id: unitId } }) : null;
    const sender = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { firstName: true, lastName: true } });
    const people = await this.prisma.person.findMany({
      where: { teamMemberships: { some: { teamId, ...(unitId ? { unitId } : {}) } }, NOT: { id: personId } },
      select: { id: true, email: true, firstName: true, lastName: true, phone: true, notificationPreferences: true },
    });
    const to = unit ? `${unit.name} (${team.name})` : team.name;
    // A text as well, if asked for and Twilio is set up (a few pence each).
    const text = dto.sms && this.notifications.smsEnabled ? SmsService.withStop(`${to}: ${subject}. ${body} - ${sender.firstName} ${sender.lastName}`) : undefined;
    this.notifications.deliver(people, {
      type: NotificationType.ANNOUNCEMENT,
      subject: `${to}: ${subject}`,
      body: `${body}\n\nFrom ${sender.firstName} ${sender.lastName}, ${to}`,
      templateKey: 'team.message',
      respectPreferences: true,
      sms: text,
    });
    await this.log(teamId, personId, `sent "${subject}" to ${people.length} ${people.length === 1 ? 'person' : 'people'} in ${to}`);
    return { sent: people.length };
  }

  // ---- Unit attendance ----------------------------------------------------

  private async assertUnitLead(teamId: string, unitId: string, personId: string, roles: string[]) {
    const a = await this.access(teamId, personId, roles);
    if (!a.canManage && a.ledUnitId !== unitId) throw new ForbiddenException('Only the unit leader or the head can take this attendance.');
    return this.unitOrThrow(teamId, unitId);
  }

  async unitAttendance(teamId: string, unitId: string, personId: string, roles: string[]) {
    const unit = await this.assertUnitLead(teamId, unitId, personId, roles);
    const [members, records] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { teamId, unitId }, include: { person: { select: PERSON_CARD } }, orderBy: { joinedAt: 'asc' } }),
      this.prisma.unitAttendance.findMany({ where: { unitId }, orderBy: { date: 'desc' }, take: 12 }),
    ]);
    return {
      unit: { id: unit.id, name: unit.name },
      members: members.map((m) => ({ ...m.person, isUnitLeader: m.isUnitLeader })),
      records: records.map((r) => ({ date: r.date.toISOString().slice(0, 10), present: r.presentIds.length, memberCount: r.memberCount, presentIds: r.presentIds })),
    };
  }

  async saveUnitAttendance(teamId: string, unitId: string, dto: { date: string; presentIds: string[] }, personId: string, roles: string[]) {
    const unit = await this.assertUnitLead(teamId, unitId, personId, roles);
    const date = dto.date?.slice(0, 10);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Please choose a date.');
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
    if (date > today) throw new BadRequestException('That date is in the future.');
    const members = await this.prisma.teamMembership.findMany({ where: { teamId, unitId }, select: { personId: true } });
    const ids = new Set(members.map((m) => m.personId));
    const presentIds = [...new Set(dto.presentIds ?? [])].filter((id) => ids.has(id));
    const at = new Date(`${date}T00:00:00Z`);
    const saved = await this.prisma.unitAttendance.upsert({
      where: { unitId_date: { unitId, date: at } },
      update: { presentIds, memberCount: ids.size, takenById: personId },
      create: { unitId, date: at, presentIds, memberCount: ids.size, takenById: personId },
    });
    await this.log(teamId, personId, `took ${unit.name} attendance for ${date.split('-').reverse().join('/')}: ${saved.presentIds.length} of ${saved.memberCount} present`);
    return { date, present: saved.presentIds.length, memberCount: saved.memberCount };
  }

  // ---- Automatic fellowships ----------------------------------------------

  /**
   * Fills Redeemer Men's, Good Women and Youth from gender and date of
   * birth. Only touches automatic places: people added by hand, heads and
   * unit leaders are never removed, and anyone taken out stays out.
   * Silent: no welcome emails for automatic placement.
   */
  async syncFellowships(now = new Date()) {
    const fellowships = await this.prisma.ministryTeam.findMany({
      where: { autoRule: { not: null } },
      include: { memberships: true, exclusions: true },
    });
    if (!fellowships.length) return { added: 0, removed: 0 };
    const people = await this.prisma.person.findMany({
      where: { NOT: { email: { endsWith: '@deleted.invalid' } } },
      select: { id: true, gender: true, dateOfBirth: true },
    });
    let added = 0;
    let removed = 0;
    for (const f of fellowships) {
      const excluded = new Set(f.exclusions.map((e) => e.personId));
      const target = new Set(people.filter((p) => !excluded.has(p.id) && fitsFellowship(f.autoRule!, p, now)).map((p) => p.id));
      const current = new Map(f.memberships.map((m) => [m.personId, m]));
      const toAdd = [...target].filter((id) => !current.has(id));
      const toRemove = f.memberships.filter((m) => m.autoPlaced && !m.isHod && !m.isUnitLeader && !target.has(m.personId)).map((m) => m.id);
      if (toAdd.length) {
        const r = await this.prisma.teamMembership.createMany({ data: toAdd.map((personId) => ({ teamId: f.id, personId, autoPlaced: true })), skipDuplicates: true });
        added += r.count;
      }
      if (toRemove.length) {
        const r = await this.prisma.teamMembership.deleteMany({ where: { id: { in: toRemove } } });
        removed += r.count;
      }
    }
    if (added || removed) this.logger.log(`Fellowships updated: ${added} added, ${removed} removed`);
    return { added, removed };
  }

// Used by Communications to resolve TEAM-scoped broadcast recipients
  // (ADR-009 — it goes through this rather than querying TeamMembership
  // directly).
  async findMemberIds(teamId: string): Promise<string[]> {
    const memberships = await this.prisma.teamMembership.findMany({ where: { teamId }, select: { personId: true } });
    return memberships.map((m) => m.personId);
  }
}
