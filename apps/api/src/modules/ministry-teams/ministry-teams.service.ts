import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';

const TEAM_INCLUDE = {
  memberships: { include: { person: { select: { id: true, firstName: true, lastName: true, photoUrl: true } } } },
} as const;

function toTeamView(
  team: { id: string; name: string; memberships: { isHod: boolean; person: unknown }[] },
  isHod: boolean,
  handoverUntil: Date | null = null,
) {
  return {
    id: team.id,
    name: team.name,
    isHod,
    // Former head of department during their 7-day view-only handover.
    handoverUntil: handoverUntil && handoverUntil > new Date() ? handoverUntil : null,
    hod: (team.memberships.find((m) => m.isHod)?.person as { id: string } | undefined) ?? null,
    members: team.memberships.map((m) => m.person),
  };
}

@Injectable()
export class MinistryTeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly notifications: NotificationsService,
  ) {}

  private static readonly PERSON = { id: true, email: true, firstName: true, lastName: true } as const;

  // "Card per team" (§10.5) for a member's own view; the same endpoint
  // shows every team in the church for ADMIN/SUPER_ADMIN (§11.5) — one
  // contract, role-aware, per the x-roles already committed to in Phase 4.
  async findTeamsFor(personId: string, isAdmin: boolean) {
    if (isAdmin) {
      const teams = await this.prisma.ministryTeam.findMany({ include: TEAM_INCLUDE, orderBy: { createdAt: 'asc' } });
      return teams.map((team) => {
        const membership = team.memberships.find((m) => (m.person as { id: string }).id === personId);
        return toTeamView(team, membership?.isHod ?? false);
      });
    }

    const memberships = await this.prisma.teamMembership.findMany({
      where: { personId },
      include: { team: { include: TEAM_INCLUDE } },
    });
    return memberships.map((m) => toTeamView(m.team, m.isHod, m.hodHandoverExpiresAt));
  }

  async findByIdFor(teamId: string, personId: string, isAdmin: boolean) {
    const membership = await this.prisma.teamMembership.findUnique({
      where: { teamId_personId: { teamId, personId } },
    });
    if (!membership && !isAdmin) throw new ForbiddenException('Not a member of this team');

    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE });
    if (!team) throw new NotFoundException('Team not found');

    return toTeamView(team, membership?.isHod ?? false, membership?.hodHandoverExpiresAt ?? null);
  }

  async create(name: string) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.ministryTeam.create({ data: { parishId, name } });
  }

  // "HOD notified (no approval needed)" (§11.5): the new member gets a
  // welcome and the head of department is told (email + portal).
  async addMember(teamId: string, personId: string) {
    const existing = await this.prisma.teamMembership.findUnique({ where: { teamId_personId: { teamId, personId } } });
    const membership = await this.prisma.teamMembership.upsert({
      where: { teamId_personId: { teamId, personId } },
      update: {},
      create: { teamId, personId },
    });
    if (!existing) {
      const team = await this.prisma.ministryTeam.findUniqueOrThrow({
        where: { id: teamId },
        include: { memberships: { where: { isHod: true }, include: { person: { select: MinistryTeamsService.PERSON } } } },
      });
      const member = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: MinistryTeamsService.PERSON });
      const hod = team.memberships[0]?.person;
      this.notifications.deliver([member], {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Welcome to the ${team.name} team`,
        body: `You've been added to the ${team.name} team. Thank you for serving!${hod ? ` Your head of department is ${hod.firstName} ${hod.lastName}.` : ''}\n\nSee your team in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.member-welcome',
        respectPreferences: false,
      });
      if (hod && hod.id !== member.id) {
        this.notifications.deliver([hod], {
          type: NotificationType.ANNOUNCEMENT,
          subject: `New member in ${team.name}`,
          body: `${member.firstName} ${member.lastName} has joined the ${team.name} team.`,
          templateKey: 'team.hod-new-member',
          respectPreferences: false,
        });
      }
    }
    return membership;
  }

  async removeMember(teamId: string, personId: string) {
    await this.prisma.teamMembership.delete({ where: { teamId_personId: { teamId, personId } } });
  }

  // "New HOD immediate access, old HOD 7-day read-only then removed"
  // (§11.5) — the read-only-then-removed enforcement needs a scheduled job
  // (Phase 13); this records the handover window so that job has something
  // to act on once it exists.
  async changeHod(teamId: string, newHodPersonId: string) {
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
    if (outgoing.length) {
      const until = sevenDaysFromNow.toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' });
      this.notifications.deliver(outgoing.map((m) => m.person), {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Thank you for leading the ${team.name} team`,
        body: `Thank you for serving as head of department for the ${team.name} team. ${hod.firstName} ${hod.lastName} now leads the team.\n\nYou can still view the team for handover until ${until}: ${this.notifications.portalUrl}/teams/${team.id}`,
        templateKey: 'team.hod-handover',
        respectPreferences: false,
      });
    }
    this.notifications.deliver([hod], {
      type: NotificationType.ANNOUNCEMENT,
      subject: `You now lead the ${team.name} team`,
      body: `You are now head of department for the ${team.name} team. Manage your team in the member portal: ${this.notifications.portalUrl}/teams/${team.id}`,
      templateKey: 'team.new-hod',
      respectPreferences: false,
    });

    return this.findByIdFor(teamId, newHodPersonId, true);
  }

  // Used by Communications to resolve TEAM-scoped broadcast recipients
  // (ADR-009 — it goes through this rather than querying TeamMembership
  // directly).
  async findMemberIds(teamId: string): Promise<string[]> {
    const memberships = await this.prisma.teamMembership.findMany({ where: { teamId }, select: { personId: true } });
    return memberships.map((m) => m.personId);
  }
}
