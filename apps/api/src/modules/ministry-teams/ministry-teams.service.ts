import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class MinistryTeamsService {
  constructor(private readonly prisma: PrismaService) {}

  // "Card per team" (§10.5) — a member's own view is scoped to teams they
  // belong to. Seeing every team in the church (for assigning people to
  // one) is an admin concern, Phase 11.
  async findMyTeams(personId: string) {
    const memberships = await this.prisma.teamMembership.findMany({
      where: { personId },
      include: {
        team: {
          include: {
            memberships: { include: { person: { select: { id: true, firstName: true, lastName: true, photoUrl: true } } } },
          },
        },
      },
    });

    return memberships.map(({ team, isHod }) => ({
      id: team.id,
      name: team.name,
      isHod,
      hod: team.memberships.find((m) => m.isHod)?.person ?? null,
      members: team.memberships.map((m) => m.person),
    }));
  }

  async findByIdForPerson(teamId: string, personId: string) {
    const membership = await this.prisma.teamMembership.findUnique({
      where: { teamId_personId: { teamId, personId } },
    });
    if (!membership) throw new ForbiddenException('Not a member of this team');

    const team = await this.prisma.ministryTeam.findUnique({
      where: { id: teamId },
      include: {
        memberships: { include: { person: { select: { id: true, firstName: true, lastName: true, photoUrl: true } } } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');

    return {
      id: team.id,
      name: team.name,
      isHod: membership.isHod,
      hod: team.memberships.find((m) => m.isHod)?.person ?? null,
      members: team.memberships.map((m) => m.person),
    };
  }
}
