import { Injectable } from '@nestjs/common';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

const STAFF: RoleName[] = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN'];
/** Departments that take the head count. */
export const ATTENDANCE_TEAMS = /^\s*(ushers?|protocol)\b/i;
/** Departments that hand out the welcome gifts. */
export const GIFT_TEAMS = /^\s*protocol\b/i;

export interface Duties {
  attendance: boolean;
  serviceChecks: boolean;
  giftCheck: boolean;
}

/**
 * Which worker tools a person needs in the portal. Staff get everything;
 * everyone else only what their department or position calls for:
 * - Attendance: Ushers and Protocol members (and QA officers)
 * - Service checks: Super Admins, QA officers, and HODs / position holders of a department with a checklist
 *   (Admins and MICs only for the departments they lead)
 * - Gift check: Protocol members and QA officers (Bro Titus hands out gifts)
 */
@Injectable()
export class DutiesService {
  constructor(private readonly prisma: PrismaService) {}

  async forPerson(personId: string, roles: readonly string[]): Promise<Duties> {
    const superAdmin = roles.includes('SUPER_ADMIN');
    const staff = roles.some((r) => STAFF.includes(r as RoleName));
    const [officer, memberships, positions, checklists] = await Promise.all([
      this.prisma.qaOfficer.findUnique({ where: { personId }, select: { personId: true } }),
      this.prisma.teamMembership.findMany({ where: { personId }, select: { teamId: true, isHod: true, team: { select: { name: true, kind: true } } } }),
      this.prisma.teamPositionHolder.findMany({ where: { personId }, select: { position: { select: { teamId: true } } } }),
      this.prisma.qaChecklist.findMany({ where: { active: true, teamId: { not: null } }, select: { teamId: true } }),
    ]);
    const led = new Set([...memberships.filter((m) => m.isHod).map((m) => m.teamId), ...positions.map((p) => p.position.teamId)]);
    const checked = new Set(checklists.map((c) => c.teamId as string));
    return {
      attendance: staff || Boolean(officer) || memberships.some((m) => m.team.kind === 'DEPARTMENT' && ATTENDANCE_TEAMS.test(m.team.name)),
      serviceChecks: superAdmin || Boolean(officer) || [...led].some((t) => checked.has(t)),
      giftCheck: staff || Boolean(officer) || memberships.some((m) => m.team.kind === 'DEPARTMENT' && GIFT_TEAMS.test(m.team.name)),
    };
  }
}
