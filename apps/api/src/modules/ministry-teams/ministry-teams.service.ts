import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SmsService } from '../mail/sms.service';
import { ConfigService } from '@nestjs/config';
import { FellowshipRule, GroupKind, NotificationType, TeamAppointmentKind, TeamRequestStatus } from '@prisma/client';
import { londonLabel, londonToUtc } from '../../common/time/london';
import { church } from '@churchos/church-config';
import { DEFAULT_MINISTRY_NAMES, MINISTRY_NAME_KEYS, MinistryNames, mergeNames, ministryNames, setMinistryNames } from './ministry-names';

/** The church's own Teams meeting link (each group can have its own instead). */
// The church's Teams link comes from church-config (CHURCH_TEAMS_LINK overrides it).
export const CHURCH_TEAMS_LINK = church.teamsLink;

const PERSON_CARD = { id: true, firstName: true, lastName: true, photoUrl: true } as const;
const RECIPIENT = { id: true, email: true, firstName: true, lastName: true, phone: true, notificationPreferences: true } as const;
const TEAM_INCLUDE = {
  memberships: { include: { person: { select: PERSON_CARD } }, orderBy: { joinedAt: 'asc' } },
  units: { orderBy: { name: 'asc' } },
  overseers: { include: { person: { select: PERSON_CARD } }, orderBy: { since: 'asc' } },
  positions: { include: { holders: true }, orderBy: { sortOrder: 'asc' } },
} as const;

export const STAFF_ROLES = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'] as const;
export function isStaff(roles: string[]): boolean {
  return STAFF_ROLES.some((r) => roles.includes(r));
}
/** The Pastor in Charge: every Super Admin. */
export function isSuper(roles: string[]): boolean {
  return roles.includes('SUPER_ADMIN');
}

export const MARITAL_STATUSES = ['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'] as const;

/** Age in whole years on `now` (UTC dates). */
export function ageOn(dob: Date, now: Date): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

export interface PlacementRule {
  ruleGender: string | null;
  ruleMarital: string[];
  ruleMinAge: number | null;
  ruleMaxAge: number | null;
}

/**
 * Who an automatic fellowship takes, by its rule (editable by Super Admins).
 * Redeemer Men's: married men (and widowed, divorced, separated). Good
 * Women: the same for women. Youth: everyone aged 13–25, married or not.
 * Anyone missing a detail the rule needs (gender, marital status, date of
 * birth) is left out until a Super Admin fills it in.
 */
export function fitsFellowship(rule: PlacementRule, p: { gender: string; maritalStatus?: string | null; dateOfBirth: Date | null }, now: Date): boolean {
  const hasAny = !!rule.ruleGender || rule.ruleMarital.length > 0 || rule.ruleMinAge != null || rule.ruleMaxAge != null;
  if (!hasAny) return false;
  if (rule.ruleGender && p.gender !== rule.ruleGender) return false;
  if (rule.ruleMarital.length && !(p.maritalStatus && rule.ruleMarital.includes(p.maritalStatus))) return false;
  if (rule.ruleMinAge != null || rule.ruleMaxAge != null) {
    if (!p.dateOfBirth) return false;
    const age = ageOn(p.dateOfBirth, now);
    if (rule.ruleMinAge != null && age < rule.ruleMinAge) return false;
    if (rule.ruleMaxAge != null && age > rule.ruleMaxAge) return false;
  }
  return true;
}

export function isMinor(dob: Date | null | undefined, now = new Date()): boolean {
  return !!dob && ageOn(dob, now) < 18;
}

type TeamWithMembers = {
  id: string;
  name: string;
  kind: GroupKind;
  autoRule: FellowshipRule | null;
  description: string | null;
  headTitle: string | null;
  memberships: { personId: string; isHod: boolean; unitId: string | null; isUnitLeader: boolean; autoPlaced: boolean; person: unknown }[];
  units: { id: string; name: string }[];
  overseers: { personId: string; person: unknown }[];
};

/** "President", "Leader", or Head of Fellowship / Head of Department. */
function headLabel(team: { kind: GroupKind; headTitle?: string | null }) {
  const n = ministryNames();
  return team.headTitle?.trim() || (team.kind === GroupKind.FELLOWSHIP ? n.headFellowship : team.kind === GroupKind.COMMUNITY ? n.headCommunity : n.headDepartment);
}

/** Fellowships first, then departments, then Community Outreach. */
const KIND_ORDER: Record<GroupKind, number> = { FELLOWSHIP: 0, DEPARTMENT: 1, COMMUNITY: 2 };

function toTeamView(team: TeamWithMembers, me: { isHod: boolean; handoverUntil?: Date | null }) {
  const hod = team.memberships.find((m) => m.isHod);
  return {
    id: team.id,
    name: team.name,
    kind: team.kind,
    autoRule: team.autoRule,
    description: team.description,
    headLabel: headLabel(team),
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
    private readonly config?: ConfigService,
  ) {}

  private static readonly PERSON = { id: true, email: true, firstName: true, lastName: true } as const;

  // ---- Names the church uses (Admin > Settings > Ministry names) ----------
  private namesLoadedAt = 0;
  /** Loads the saved names (at most once a minute) so labels and messages use them. */
  async loadNames(): Promise<MinistryNames> {
    if (Date.now() - this.namesLoadedAt > 60_000) {
      try {
        const s = await this.prisma.parishSettings.findFirst({ select: { ministryNamesJson: true } });
        setMinistryNames(mergeNames(s?.ministryNamesJson));
      } catch {
        // keep the names we have
      }
      this.namesLoadedAt = Date.now();
    }
    return ministryNames();
  }

  async getNames() {
    return { names: await this.loadNames(), defaults: DEFAULT_MINISTRY_NAMES };
  }

  /** Super Admins rename groups and leaders. Blank goes back to the default. */
  async saveNames(input: Record<string, unknown>) {
    const clean: Partial<MinistryNames> = {};
    for (const k of MINISTRY_NAME_KEYS) {
      const v = input?.[k];
      if (v === undefined) continue;
      if (typeof v !== 'string') throw new BadRequestException('Names must be text.');
      if (v.trim().length > 40) throw new BadRequestException('Please keep each name under 40 characters.');
      if (v.trim() && v.trim() !== DEFAULT_MINISTRY_NAMES[k]) clean[k] = v.trim();
    }
    const settings = await this.prisma.parishSettings.findFirst({ select: { id: true } });
    if (!settings) throw new NotFoundException('Church settings not found.');
    await this.prisma.parishSettings.update({ where: { id: settings.id }, data: { ministryNamesJson: clean } });
    setMinistryNames(mergeNames(clean));
    this.namesLoadedAt = Date.now();
    return this.getNames();
  }

  // Departments and fellowships a member belongs to; staff see every group.
  async findTeamsFor(personId: string, staff: boolean) {
    await this.loadNames();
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
      .map((o) => ({ ...toTeamView(o.team, { isHod: false }), myUnit: null, isUnitLeader: false, isOverseer: true, isMember: false }));
    return [
      ...oversight,
      ...memberships
      .sort((a, b) => (a.team.kind === b.team.kind ? a.team.name.localeCompare(b.team.name) : KIND_ORDER[a.team.kind] - KIND_ORDER[b.team.kind]))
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
    const superAdmin = isSuper(roles);
    const isHod = !!membership?.isHod;
    const isOverseer = !!overseer;
    return {
      membership,
      staff,
      superAdmin,
      isHod,
      isOverseer,
      canManage: staff || isOverseer || isHod,
      // Super Admins appoint the head; a Minister in Charge can put one
      // forward for a Super Admin to approve.
      // Only a Super Admin appoints the Head/HOD (church decision 25/12/2026).
      canAppointHead: superAdmin,
      // Unit leaders: Super Admins and the Minister in Charge straight away;
      // the head's choice waits for their approval.
      leaderNeedsApproval: !(superAdmin || isOverseer),
      ledUnitId: membership?.isUnitLeader ? membership.unitId : null,
    };
  }

  private async assertManage(teamId: string, personId: string, roles: string[]) {
    const a = await this.access(teamId, personId, roles);
    if (!a.canManage) throw new ForbiddenException('Only the head of this group or church admins can do that.');
    return a;
  }

  async findByIdFor(teamId: string, personId: string, roles: string[] | boolean) {
    await this.loadNames();
    const roleList = Array.isArray(roles) ? roles : roles ? ['ADMIN'] : [];
    const a = await this.access(teamId, personId, roleList);
    if (!a.membership && !a.staff && !a.isOverseer) throw new ForbiddenException('Not a member of this group');

    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE });
    if (!team) throw new NotFoundException('Group not found');
    const now = new Date();

    // Contact details only for the head, Minister in Charge and church admins
    // (UK GDPR: their own group only), and never for under-18s.
    const details = new Map(
      (await this.prisma.person.findMany({ where: { id: { in: team.memberships.map((m) => m.personId) } }, select: { id: true, email: true, phone: true, dateOfBirth: true } })).map((p) => [p.id, p]),
    );
    const contactFor = (id: string) => {
      const d = details.get(id);
      if (!a.canManage || !d || isMinor(d.dateOfBirth, now)) return {};
      return { email: d.email.endsWith('@deleted.invalid') ? null : d.email, phone: d.phone };
    };

    const view = toTeamView(team, { isHod: a.isHod, handoverUntil: a.membership?.hodHandoverExpiresAt ?? null });
    const [activity, requests, meetings] = await Promise.all([
      a.canManage
        ? this.prisma.teamActivity.findMany({ where: { teamId }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, summary: true, createdAt: true } })
        : Promise.resolve([]),
      a.canManage ? this.prisma.teamAppointmentRequest.findMany({ where: { teamId, status: TeamRequestStatus.PENDING }, orderBy: { createdAt: 'asc' } }) : Promise.resolve([]),
      this.prisma.teamMeeting.findMany({ where: { teamId, endsAt: { gt: now } }, orderBy: { startsAt: 'asc' }, take: 20 }),
    ]);
    const names = new Map(
      (await this.prisma.person.findMany({
        where: { id: { in: [...new Set([...requests.flatMap((r) => [r.personId, r.requestedById]), ...team.positions.flatMap((p) => p.holders.map((h) => h.personId))])] } },
        select: PERSON_CARD,
      })).map((p) => [p.id, p]),
    );
    const unitName = (id: string | null) => (id ? team.units.find((u) => u.id === id)?.name ?? null : null);
    const myUnitId = a.membership?.unitId ?? null;
    return {
      ...view,
      smsEnabled: this.notifications.smsEnabled,
      isOverseer: a.isOverseer,
      isSuperAdmin: a.superAdmin,
      canAssignMinister: a.superAdmin,
      canEditGroup: a.superAdmin,
      leaderNeedsApproval: a.leaderNeedsApproval,
      activity,
      canManage: a.canManage,
      canAppointHead: a.canAppointHead,
      ledUnitId: a.ledUnitId,
      myUnitId,
      headTitle: team.headTitle,
      meetingLink: team.meetingLink,
      takesAttendance: team.takesAttendance,
      rule: team.autoRule ? { ruleGender: team.ruleGender, ruleMarital: team.ruleMarital, ruleMinAge: team.ruleMinAge, ruleMaxAge: team.ruleMaxAge } : null,
      positions: team.positions.map((p) => ({ id: p.id, name: p.name, holders: p.holders.map((h) => names.get(h.personId)).filter(Boolean) })),
      requests: requests.map((r) => ({
        id: r.id,
        kind: r.kind,
        person: names.get(r.personId) ?? null,
        requestedBy: names.get(r.requestedById) ?? null,
        unit: unitName(r.unitId),
        createdAt: r.createdAt,
        canDecide: r.kind === TeamAppointmentKind.HOD ? a.superAdmin : a.superAdmin || a.isOverseer,
      })),
      meetings: meetings
        .filter((m) => a.canManage || !m.unitId || m.unitId === myUnitId)
        .map((m) => ({ id: m.id, title: m.title, unit: unitName(m.unitId), unitId: m.unitId, startsAt: m.startsAt, endsAt: m.endsAt, link: m.link, mine: m.createdById === personId })),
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
        isMinor: isMinor(details.get(m.personId)?.dateOfBirth, now),
        ...contactFor(m.personId),
      })),
    };
  }

  async create(name: string, kind: GroupKind = GroupKind.DEPARTMENT, description?: string) {
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please give the group a name.');
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.ministryTeam.create({ data: { parishId, name: clean, kind, description: description?.trim() || null } });
  }

  /** Super Admins: name, description, head title, Teams link and (fellowships) the placement rule. */
  async update(
    teamId: string,
    data: { name?: string; description?: string; headTitle?: string; meetingLink?: string; kind?: string; takesAttendance?: boolean; ruleGender?: string | null; ruleMarital?: string[]; ruleMinAge?: number | null; ruleMaxAge?: number | null },
    actorId?: string,
  ) {
    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Group not found');
    const link = data.meetingLink === undefined ? undefined : data.meetingLink.trim() || null;
    if (link && !/^https:\/\/[^\s]+$/.test(link)) throw new BadRequestException('Please paste the full Teams link, starting https://');
    const ruleData: Record<string, unknown> = {};
    // Move the group to another menu (Fellowship / Department / Community Outreach).
    if (data.kind !== undefined && data.kind !== team.kind) {
      if (!(Object.values(GroupKind) as string[]).includes(data.kind)) throw new BadRequestException('Unknown kind of group.');
      if (team.autoRule) throw new BadRequestException('This fellowship fills itself automatically, so it stays a fellowship.');
      ruleData.kind = data.kind as GroupKind;
    }
    if (team.autoRule) {
      if (data.ruleGender !== undefined) {
        if (data.ruleGender && !['MALE', 'FEMALE'].includes(data.ruleGender)) throw new BadRequestException('Gender must be male, female or any.');
        ruleData.ruleGender = data.ruleGender || null;
      }
      if (data.ruleMarital !== undefined) ruleData.ruleMarital = data.ruleMarital.filter((m) => (MARITAL_STATUSES as readonly string[]).includes(m));
      for (const k of ['ruleMinAge', 'ruleMaxAge'] as const) {
        if (data[k] !== undefined) {
          const v = data[k] === null || (data[k] as unknown) === '' ? null : Number(data[k]);
          if (v !== null && (!Number.isInteger(v) || v < 0 || v > 120)) throw new BadRequestException('Ages must be whole numbers.');
          ruleData[k] = v;
        }
      }
    }
    const updated = await this.prisma.ministryTeam.update({
      where: { id: teamId },
      data: {
        name: data.name?.trim() || undefined,
        description: data.description === undefined ? undefined : data.description.trim() || null,
        headTitle: data.headTitle === undefined ? undefined : data.headTitle.trim() || null,
        meetingLink: link,
        takesAttendance: data.takesAttendance === undefined ? undefined : Boolean(data.takesAttendance),
        ...ruleData,
      },
    });
    if (data.name && data.name.trim() !== team.name) await this.log(teamId, actorId, `renamed the group from ${team.name} to ${updated.name}`);
    if (updated.takesAttendance !== team.takesAttendance) await this.log(teamId, actorId, updated.takesAttendance ? 'set the group to take attendance' : 'stopped the group taking attendance');
    const kindChanged = 'kind' in ruleData;
    if (kindChanged) {
      const n = ministryNames();
      const label = (k: GroupKind) => (k === GroupKind.FELLOWSHIP ? n.fellowship : k === GroupKind.COMMUNITY ? n.community : n.department);
      await this.log(teamId, actorId, `moved the group from ${label(team.kind)} to ${label(updated.kind)}`);
    }
    if (Object.keys(ruleData).length > (kindChanged ? 1 : 0)) await this.log(teamId, actorId, 'changed who is placed here automatically');
    return updated;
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
    await this.log(teamId, actorId, `made ${person.firstName} ${person.lastName} ${ministryNames().minister}`);
    this.notifications.deliver([person], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You are now ${ministryNames().minister} of ${team.name}`,
      body: `You now oversee ${team.name}. You can see its members, units and recent activity, appoint its ${headLabel(team).toLowerCase()} and message the group in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.minister-in-charge',
      respectPreferences: false,
    });
    return row;
  }

  async removeOverseer(teamId: string, personId: string, actorId: string) {
    await this.prisma.teamOverseer.deleteMany({ where: { teamId, personId } });
    await this.log(teamId, actorId, `removed ${await this.nameOf(personId)} as ${ministryNames().minister}`);
  }

  // ---- Positions (Super Admins) -------------------------------------------

  private assertSuper(roles: string[]) {
    if (!isSuper(roles)) throw new ForbiddenException('Only the Pastor in Charge (Super Admins) can do that.');
  }

  async addPosition(teamId: string, name: string, actorId: string, roles: string[]) {
    this.assertSuper(roles);
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please name the position.');
    if (await this.prisma.teamPosition.findUnique({ where: { teamId_name: { teamId, name: clean } } })) throw new ConflictException('That position already exists.');
    const count = await this.prisma.teamPosition.count({ where: { teamId } });
    const pos = await this.prisma.teamPosition.create({ data: { teamId, name: clean, sortOrder: count } });
    await this.log(teamId, actorId, `added the position ${clean}`);
    return pos;
  }

  async renamePosition(teamId: string, positionId: string, name: string, actorId: string, roles: string[]) {
    this.assertSuper(roles);
    const pos = await this.prisma.teamPosition.findFirst({ where: { id: positionId, teamId } });
    if (!pos) throw new NotFoundException('Position not found');
    const clean = name?.trim();
    if (!clean) throw new BadRequestException('Please name the position.');
    await this.log(teamId, actorId, `renamed the position ${pos.name} to ${clean}`);
    return this.prisma.teamPosition.update({ where: { id: positionId }, data: { name: clean } });
  }

  async removePosition(teamId: string, positionId: string, actorId: string, roles: string[]) {
    this.assertSuper(roles);
    const pos = await this.prisma.teamPosition.findFirst({ where: { id: positionId, teamId } });
    if (!pos) throw new NotFoundException('Position not found');
    await this.prisma.teamPosition.delete({ where: { id: positionId } });
    await this.log(teamId, actorId, `removed the position ${pos.name}`);
  }

  async setPositionHolder(teamId: string, positionId: string, personId: string, holds: boolean, actorId: string, roles: string[]) {
    this.assertSuper(roles);
    const pos = await this.prisma.teamPosition.findFirst({ where: { id: positionId, teamId } });
    if (!pos) throw new NotFoundException('Position not found');
    const member = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId } } });
    if (!member) throw new BadRequestException('Add them to the group first.');
    const who = await this.nameOf(personId);
    if (holds) {
      await this.prisma.teamPositionHolder.upsert({ where: { positionId_personId: { positionId, personId } }, update: {}, create: { positionId, personId } });
      await this.log(teamId, actorId, `made ${who} ${pos.name}`);
    } else {
      await this.prisma.teamPositionHolder.deleteMany({ where: { positionId, personId } });
      await this.log(teamId, actorId, `removed ${who} as ${pos.name}`);
    }
  }

  // ---- Appointments needing approval ---------------------------------------

  private async requestAppointment(teamId: string, kind: TeamAppointmentKind, personId: string, unitId: string | null, actorId: string) {
    const existing = await this.prisma.teamAppointmentRequest.findFirst({ where: { teamId, kind, personId, unitId, status: TeamRequestStatus.PENDING } });
    if (existing) return { pending: true, requestId: existing.id };
    const req = await this.prisma.teamAppointmentRequest.create({ data: { teamId, kind, personId, unitId, requestedById: actorId } });
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId }, include: { overseers: true } });
    const [who, by] = [await this.nameOf(personId), await this.nameOf(actorId)];
    const unit = unitId ? (await this.prisma.teamUnit.findUnique({ where: { id: unitId } }))?.name : null;
    const what = kind === TeamAppointmentKind.HOD ? `${headLabel(team)} of ${team.name}` : `leader of the ${unit} unit in ${team.name}`;
    await this.log(teamId, actorId, `put forward ${who} as ${kind === TeamAppointmentKind.HOD ? headLabel(team) : `leader of ${unit}`} (waiting for approval)`);
    // Who can approve: Super Admins always; the Minister in Charge for unit leaders.
    const supers = await this.notifications.superAdmins();
    const overseers = kind === TeamAppointmentKind.UNIT_LEADER
      ? await this.prisma.person.findMany({ where: { id: { in: team.overseers.map((o) => o.personId) } }, select: MinistryTeamsService.PERSON })
      : [];
    const approvers = [...new Map([...supers, ...overseers].filter((p) => p.id !== actorId).map((p) => [p.id, p])).values()];
    if (approvers.length) {
      this.notifications.deliver(approvers, {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Approval needed: ${who} as ${what}`,
        body: `${by} has put forward ${who} as ${what}. It takes effect once approved.\n\nApprove or decline here: ${this.notifications.portalUrl}/teams/${teamId}`,
        templateKey: 'team.appointment-request',
        respectPreferences: false,
      });
    }
    return { pending: true, requestId: req.id };
  }

  async decideRequest(teamId: string, requestId: string, approve: boolean, actorId: string, roles: string[]) {
    const req = await this.prisma.teamAppointmentRequest.findFirst({ where: { id: requestId, teamId } });
    if (!req) throw new NotFoundException('Request not found');
    if (req.status !== TeamRequestStatus.PENDING) throw new ConflictException('This has already been decided.');
    const a = await this.access(teamId, actorId, roles);
    const allowed = req.kind === TeamAppointmentKind.HOD ? a.superAdmin : a.superAdmin || a.isOverseer;
    if (!allowed) throw new ForbiddenException(req.kind === TeamAppointmentKind.HOD ? 'Only a Super Admin can approve a new head.' : `Only the ${ministryNames().minister} or a Super Admin can approve this.`);
    await this.prisma.teamAppointmentRequest.update({ where: { id: requestId }, data: { status: approve ? TeamRequestStatus.APPROVED : TeamRequestStatus.DECLINED, decidedById: actorId, decidedAt: new Date() } });
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const who = await this.nameOf(req.personId);
    const unit = req.unitId ? (await this.prisma.teamUnit.findUnique({ where: { id: req.unitId } }))?.name : null;
    const role = req.kind === TeamAppointmentKind.HOD ? headLabel(team) : `leader of ${unit}`;
    if (approve) {
      if (req.kind === TeamAppointmentKind.HOD) await this.applyHod(teamId, req.personId, actorId);
      else if (req.unitId) await this.applyUnitLeader(teamId, req.unitId, req.personId, actorId);
    } else {
      await this.log(teamId, actorId, `declined ${who} as ${role}`);
    }
    const requester = await this.prisma.person.findUnique({ where: { id: req.requestedById }, select: MinistryTeamsService.PERSON });
    if (requester && requester.id !== actorId) {
      this.notifications.deliver([requester], {
        type: NotificationType.ANNOUNCEMENT,
        subject: `${approve ? 'Approved' : 'Not approved'}: ${who} as ${role}`,
        body: approve ? `${who} is now ${role} in ${team.name}.` : `${who} was not approved as ${role} in ${team.name}. Please speak to the Pastor in Charge or the ${ministryNames().minister} if you'd like to discuss it.`,
        templateKey: 'team.appointment-decision',
        respectPreferences: false,
      });
    }
    return { status: approve ? 'APPROVED' : 'DECLINED' };
  }

  private async applyUnitLeader(teamId: string, unitId: string, memberId: string, actorId: string) {
    await this.prisma.teamMembership.upsert({
      where: { teamId_personId: { teamId, personId: memberId } },
      update: { unitId, isUnitLeader: true },
      create: { teamId, personId: memberId, unitId, isUnitLeader: true },
    });
    const [team, unit, person] = await Promise.all([
      this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } }),
      this.prisma.teamUnit.findUniqueOrThrow({ where: { id: unitId } }),
      this.prisma.person.findUniqueOrThrow({ where: { id: memberId }, select: MinistryTeamsService.PERSON }),
    ]);
    await this.log(teamId, actorId, `made ${person.firstName} ${person.lastName} leader of ${unit.name}`);
    this.notifications.deliver([person], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You now lead the ${unit.name} unit`,
      body: `You are now the unit leader for ${unit.name} in ${team.name}. You can message your unit, take its attendance and set up online meetings in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.unit-leader',
      respectPreferences: false,
    });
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

  /**
   * Put a member in a unit (or none) and make them its leader or not.
   * A new leader named by the head waits for the Minister in Charge or a
   * Super Admin to approve; their place in the unit changes straight away.
   */
  async setPlacement(teamId: string, memberId: string, dto: { unitId?: string | null; isUnitLeader?: boolean }, personId: string, roles: string[]) {
    const a = await this.assertManage(teamId, personId, roles);
    const m = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId: memberId } } });
    if (!m) throw new NotFoundException('Not a member of this group');
    const unitId = dto.unitId === undefined ? m.unitId : dto.unitId;
    if (unitId) await this.unitOrThrow(teamId, unitId);
    const wantsLeader = unitId ? (dto.isUnitLeader ?? (unitId === m.unitId ? m.isUnitLeader : false)) : false;
    const becomingLeader = wantsLeader && !(m.isUnitLeader && unitId === m.unitId);

    if (becomingLeader && a.leaderNeedsApproval) {
      if (unitId !== m.unitId) await this.prisma.teamMembership.update({ where: { id: m.id }, data: { unitId, isUnitLeader: false } });
      return this.requestAppointment(teamId, TeamAppointmentKind.UNIT_LEADER, memberId, unitId!, personId);
    }
    if (becomingLeader) {
      await this.applyUnitLeader(teamId, unitId!, memberId, personId);
      return { pending: false };
    }
    const updated = await this.prisma.teamMembership.update({ where: { id: m.id }, data: { unitId, isUnitLeader: wantsLeader } });
    if (unitId !== m.unitId || wantsLeader !== m.isUnitLeader) {
      const who = await this.nameOf(memberId);
      const uName = unitId ? (await this.prisma.teamUnit.findUnique({ where: { id: unitId } }))?.name : null;
      const what = !wantsLeader && m.isUnitLeader && unitId === m.unitId ? `removed ${who} as leader of ${uName}` : uName ? `moved ${who} to ${uName}` : `took ${who} out of their unit`;
      await this.log(teamId, personId, what);
    }
    return { pending: false, membership: updated };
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
        body: `You've been added to ${team.name}.${team.kind === GroupKind.DEPARTMENT ? ' Thank you for serving!' : ''}${hod ? ` Your ${headLabel(team).toLowerCase()} is ${hod.firstName} ${hod.lastName}.` : ''}\n\nSee it in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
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
      if (!a.canAppointHead) throw new ForbiddenException('Only a Super Admin can appoint the head.');
    }
    // The head can be anyone in the church (they're added to the group), but
    // not an under-18.
    const p = await this.prisma.person.findUnique({ where: { id: newHodPersonId }, select: { dateOfBirth: true, isMinor: true, email: true } });
    if (!p || p.email?.endsWith('@deleted.invalid')) throw new NotFoundException('That person could not be found.');
    if (p.isMinor || (p.dateOfBirth && ageOn(p.dateOfBirth, new Date()) < 18)) throw new BadRequestException('The head must be 18 or over.');
    await this.applyHod(teamId, newHodPersonId, actor?.id);
    return { pending: false };
  }

  private async applyHod(teamId: string, newHodPersonId: string, actorId?: string) {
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
    await this.log(teamId, actorId, `made ${hod.firstName} ${hod.lastName} ${headLabel(team)}`);
    if (outgoing.length) {
      const until = sevenDaysFromNow.toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' });
      this.notifications.deliver(outgoing.map((m) => m.person), {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Thank you for leading ${team.name}`,
        body: `Thank you for serving as ${headLabel(team).toLowerCase()} for ${team.name}. ${hod.firstName} ${hod.lastName} now leads it.\n\nYou can still view it for handover until ${until}: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.hod-handover',
        respectPreferences: false,
      });
    }
    this.notifications.deliver([hod], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You now lead ${team.name}`,
      body: `You are now ${headLabel(team).toLowerCase()} for ${team.name}. You can add members, set up units and put forward unit leaders in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.new-hod',
      respectPreferences: false,
    });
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
      select: { ...RECIPIENT, dateOfBirth: true, guardianPersonId: true, familyId: true },
    });
    const to = unit ? `${unit.name} (${team.name})` : team.name;
    await this.copyGuardians(people, (child) => ({
      subject: `${to}: ${subject} (copy for ${child})`,
      body: `You're receiving a copy because ${child} is in ${to}.\n\n${body}\n\nFrom ${sender.firstName} ${sender.lastName}, ${to}`,
    }), 'team.message.guardian');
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

  /**
   * Under-18s: a parent or guardian gets a copy of what's sent to them —
   * the guardian linked to their account and the adults at the head of
   * their household (both parents).
   */
  private async copyGuardians(
    recipients: { id: string; firstName: string; lastName: string; dateOfBirth: Date | null; guardianPersonId: string | null; familyId: string | null }[],
    make: (childNames: string) => { subject: string; body: string },
    templateKey: string,
  ) {
    const minors = recipients.filter((r) => isMinor(r.dateOfBirth));
    if (!minors.length) return 0;
    const already = new Set(recipients.map((r) => r.id));
    const byGuardian = new Map<string, string[]>();
    const familyIds = [...new Set(minors.map((m) => m.familyId).filter(Boolean))] as string[];
    const heads = familyIds.length
      ? await this.prisma.person.findMany({ where: { familyId: { in: familyIds }, familyRole: { in: ['HEAD', 'SPOUSE'] }, NOT: { email: { endsWith: '@deleted.invalid' } } }, select: { id: true, familyId: true, dateOfBirth: true } })
      : [];
    for (const m of minors) {
      const ids = new Set<string>();
      if (m.guardianPersonId) ids.add(m.guardianPersonId);
      for (const h of heads) if (h.familyId === m.familyId && h.id !== m.id && !isMinor(h.dateOfBirth)) ids.add(h.id);
      for (const g of ids) if (!already.has(g)) byGuardian.set(g, [...(byGuardian.get(g) ?? []), m.firstName]);
    }
    if (!byGuardian.size) return 0;
    const guardians = await this.prisma.person.findMany({ where: { id: { in: [...byGuardian.keys()] } }, select: RECIPIENT });
    for (const g of guardians) {
      const { subject, body } = make(byGuardian.get(g.id)!.join(' and '));
      this.notifications.deliver([g], { type: NotificationType.ANNOUNCEMENT, subject, body, templateKey, respectPreferences: false });
    }
    return guardians.length;
  }

  /** The head, Minister in Charge or admins message one member (never an under-18). */
  async messageOne(teamId: string, memberId: string, dto: { subject: string; body: string; sms?: boolean }, personId: string, roles: string[]) {
    await this.assertManage(teamId, personId, roles);
    const subject = dto.subject?.trim();
    const body = dto.body?.trim();
    if (!subject || !body) throw new BadRequestException('Please write a subject and a message.');
    const member = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId: memberId } } });
    if (!member) throw new NotFoundException('Not a member of this group');
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: memberId }, select: { ...RECIPIENT, dateOfBirth: true } });
    if (isMinor(person.dateOfBirth)) throw new ForbiddenException('One-to-one messages to under-18s are turned off. Message the group or unit instead; their parent or guardian is copied in.');
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const sender = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { firstName: true, lastName: true } });
    const text = dto.sms && this.notifications.smsEnabled ? SmsService.fit(`${subject}. ${body} - ${sender.firstName} ${sender.lastName}, ${team.name}`) : undefined;
    this.notifications.deliver([person], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `${team.name}: ${subject}`,
      body: `${body}\n\nFrom ${sender.firstName} ${sender.lastName}, ${team.name}`,
      templateKey: 'team.message.one',
      respectPreferences: false,
      sms: text,
    });
    await this.log(teamId, personId, `sent "${subject}" to ${person.firstName} ${person.lastName}`);
    return { sent: 1 };
  }

  // ---- Online meetings (Teams) ---------------------------------------------

  private churchLink() {
    return this.config?.get<string>('churchTeamsLink') || CHURCH_TEAMS_LINK;
  }

  private meetingTimes(dto: { date: string; start: string; minutes?: number }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dto.date ?? '') || !/^\d{2}:\d{2}$/.test(dto.start ?? '')) throw new BadRequestException('Please choose a date and start time.');
    const minutes = Math.round(Number(dto.minutes ?? 60));
    if (!Number.isFinite(minutes) || minutes < 15 || minutes > 240) throw new BadRequestException('Meetings can be 15 minutes to 4 hours long.');
    const startsAt = londonToUtc(dto.date, dto.start);
    if (startsAt.getTime() < Date.now() - 5 * 60_000) throw new BadRequestException('That time has already passed.');
    return { startsAt, endsAt: new Date(startsAt.getTime() + minutes * 60_000) };
  }

  private async assertCanBook(teamId: string, unitId: string | null, personId: string, roles: string[]) {
    const a = await this.access(teamId, personId, roles);
    if (a.canManage) return a;
    if (unitId && a.ledUnitId === unitId) return a;
    throw new ForbiddenException('Only the unit leader or the head can set up this meeting.');
  }

  /** Other meetings already on the same Teams link at that time. */
  async meetingClashes(teamId: string, dto: { unitId?: string; date: string; start: string; minutes?: number }, personId: string, roles: string[]) {
    await this.assertCanBook(teamId, dto.unitId || null, personId, roles);
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const { startsAt, endsAt } = this.meetingTimes(dto);
    const link = team.meetingLink || this.churchLink();
    const clashes = await this.prisma.teamMeeting.findMany({
      where: { link, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
      include: { team: { select: { name: true } } },
      orderBy: { startsAt: 'asc' },
    });
    const unitNames = new Map((await this.prisma.teamUnit.findMany({ where: { id: { in: clashes.map((c) => c.unitId).filter(Boolean) as string[] } } })).map((u) => [u.id, u.name]));
    return {
      link,
      clashes: clashes.map((c) => ({ title: c.title, group: c.unitId ? `${unitNames.get(c.unitId) ?? 'A unit'} (${c.team.name})` : c.team.name, startsAt: c.startsAt, endsAt: c.endsAt })),
    };
  }

  async createMeeting(teamId: string, dto: { unitId?: string; title: string; date: string; start: string; minutes?: number }, personId: string, roles: string[]) {
    const unitId = dto.unitId || null;
    await this.assertCanBook(teamId, unitId, personId, roles);
    if (unitId) await this.unitOrThrow(teamId, unitId);
    const title = dto.title?.trim();
    if (!title) throw new BadRequestException('Please give the meeting a title.');
    const { startsAt, endsAt } = this.meetingTimes(dto);
    const team = await this.prisma.ministryTeam.findUniqueOrThrow({ where: { id: teamId } });
    const link = team.meetingLink || this.churchLink();
    if (!link) throw new BadRequestException("Add a Teams link for this group first (Edit group › Teams link). The church doesn't have one set yet.");
    const meeting = await this.prisma.teamMeeting.create({ data: { teamId, unitId, title, startsAt, endsAt, link, createdById: personId } });
    const unit = unitId ? await this.prisma.teamUnit.findUnique({ where: { id: unitId } }) : null;
    const to = unit ? `${unit.name} (${team.name})` : team.name;
    const host = await this.nameOf(personId);
    const people = await this.prisma.person.findMany({
      where: { teamMemberships: { some: { teamId, ...(unitId ? { unitId } : {}) } }, NOT: { id: personId } },
      select: { ...RECIPIENT, dateOfBirth: true, guardianPersonId: true, familyId: true },
    });
    const when = `${londonLabel(startsAt)} to ${endsAt.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}`;
    const details = `${title}\nWhen: ${when} (UK time)\nJoin on Microsoft Teams: ${link}\n\nSet up by ${host} for ${to}.`;
    this.notifications.deliver(people, {
      type: NotificationType.ANNOUNCEMENT,
      subject: `Online meeting: ${title} (${to})`,
      body: details,
      templateKey: 'team.meeting',
      respectPreferences: false,
    });
    await this.copyGuardians(people, (child) => ({
      subject: `Online meeting: ${title} (copy for ${child})`,
      body: `You're receiving a copy because ${child} is in ${to}.\n\n${details}`,
    }), 'team.meeting.guardian');
    await this.log(teamId, personId, `set up an online meeting "${title}" for ${to} on ${when}`);
    return { meeting, invited: people.length };
  }

  async cancelMeeting(teamId: string, meetingId: string, personId: string, roles: string[]) {
    const m = await this.prisma.teamMeeting.findFirst({ where: { id: meetingId, teamId } });
    if (!m) throw new NotFoundException('Meeting not found');
    const a = await this.access(teamId, personId, roles);
    if (!a.canManage && m.createdById !== personId) throw new ForbiddenException('Only whoever set it up or the head can cancel this meeting.');
    await this.prisma.teamMeeting.delete({ where: { id: meetingId } });
    const people = await this.prisma.person.findMany({
      where: { teamMemberships: { some: { teamId, ...(m.unitId ? { unitId: m.unitId } : {}) } }, NOT: { id: personId } },
      select: RECIPIENT,
    });
    this.notifications.deliver(people, {
      type: NotificationType.ANNOUNCEMENT,
      subject: `Cancelled: ${m.title}`,
      body: `The online meeting "${m.title}" on ${londonLabel(m.startsAt)} has been cancelled.`,
      templateKey: 'team.meeting.cancelled',
      respectPreferences: false,
    });
    await this.log(teamId, personId, `cancelled the online meeting "${m.title}"`);
  }

  // ---- Missing details (Super Admins) ---------------------------------------

  /** People the fellowship rules can't place yet: no Male/Female or marital status. */
  async missingDetails(roles: string[]) {
    this.assertSuper(roles);
    return this.prisma.person.findMany({
      where: { NOT: { email: { endsWith: '@deleted.invalid' } }, OR: [{ gender: 'NOT_SPECIFIED' }, { maritalStatus: null }, { maritalStatus: '' }] },
      select: { id: true, firstName: true, lastName: true, memberNumber: true, gender: true, maritalStatus: true, dateOfBirth: true },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
  }

  async fixDetails(personId: string, dto: { gender?: string; maritalStatus?: string }, roles: string[]) {
    this.assertSuper(roles);
    if (dto.gender && !['MALE', 'FEMALE'].includes(dto.gender)) throw new BadRequestException('Please choose male or female.');
    if (dto.maritalStatus && !(MARITAL_STATUSES as readonly string[]).includes(dto.maritalStatus)) throw new BadRequestException('Please choose a marital status.');
    await this.prisma.person.update({
      where: { id: personId },
      data: { ...(dto.gender ? { gender: dto.gender as 'MALE' | 'FEMALE' } : {}), ...(dto.maritalStatus ? { maritalStatus: dto.maritalStatus } : {}) },
    });
    await this.syncFellowships();
    return { ok: true };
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
   * Fills the automatic fellowships from each one's rule (gender, marital
   * status, age). Only touches automatic places: people added by hand, heads and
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
      select: { id: true, gender: true, maritalStatus: true, dateOfBirth: true },
    });
    let added = 0;
    let removed = 0;
    for (const f of fellowships) {
      const excluded = new Set(f.exclusions.map((e) => e.personId));
      const target = new Set(people.filter((p) => !excluded.has(p.id) && fitsFellowship(f, p, now)).map((p) => p.id));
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
