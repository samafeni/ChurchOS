import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';

const TEAM_INCLUDE = {
  memberships: { include: { person: { select: { id: true, firstName: true, lastName: true, photoUrl: true } } } },
} as const;

function toTeamView(team: { id: string; name: string; memberships: { isHod: boolean; person: unknown }[] }, isHod: boolean) {
  return {
    id: team.id,
    name: team.name,
    isHod,
    hod: (team.memberships.find((m) => m.isHod)?.person as { id: string } | undefined) ?? null,
    members: team.memberships.map((m) => m.person),
  };
}

@Injectable()
export class MinistryTeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
  ) {}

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
    return memberships.map((m) => toTeamView(m.team, m.isHod));
  }

  async findByIdFor(teamId: string, personId: string, isAdmin: boolean) {
    const membership = await this.prisma.teamMembership.findUnique({
      where: { teamId_personId: { teamId, personId } },
    });
    if (!membership && !isAdmin) throw new ForbiddenException('Not a member of this team');

    const team = await this.prisma.ministryTeam.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE });
    if (!team) throw new NotFoundException('Team not found');

    return toTeamView(team, membership?.isHod ?? false);
  }

  async create(name: string) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.ministryTeam.create({ data: { parishId, name } });
  }

  // "HOD notified (no approval needed)" (§11.5) — the notification itself
  // is Phase 13 (n8n); this does the membership half.
  async addMember(teamId: string, personId: string) {
    return this.prisma.teamMembership.upsert({
      where: { teamId_personId: { teamId, personId } },
      update: {},
      create: { teamId, personId },
    });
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
