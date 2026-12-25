import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

// "1 joins, 3 join, 5 join, 10 join, every 5 after" (§10.13).
function milestonesEarnedFor(totalReferred: number): number[] {
  const thresholds = [1, 3, 5, 10];
  const earned = thresholds.filter((t) => totalReferred >= t);
  for (let t = 15; t <= totalReferred; t += 5) earned.push(t);
  return earned;
}

@Injectable()
export class ReferralsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({
      where: { id: personId },
      include: { referredPeople: { select: { id: true } } },
    });
    const totalReferred = person.referredPeople.length;

    // Back-fill any milestone the person has newly crossed since we last
    // looked — this is checked on read rather than at referral-signup time,
    // since that's the one place both numbers are guaranteed in sync.
    const earnedThresholds = milestonesEarnedFor(totalReferred);
    const existing = await this.prisma.referralMilestone.findMany({ where: { personId } });
    const existingSet = new Set(existing.map((m) => m.milestone));
    const newMilestones = earnedThresholds.filter((m) => !existingSet.has(m));

    if (newMilestones.length > 0) {
      await this.prisma.referralMilestone.createMany({
        data: newMilestones.map((milestone) => ({ personId, milestone })),
        skipDuplicates: true,
      });
    }

    const milestones = await this.prisma.referralMilestone.findMany({
      where: { personId },
      orderBy: { milestone: 'asc' },
    });

    return { referralCode: person.referralCode, totalReferred, milestones };
  }

  // "This month + all-time leaderboard" (§11.15). `period` isn't in the
  // Phase 4 contract's query params — added here since the summary clearly
  // implies two views; the frontend calls this twice (once per period).
  async findLeaderboard(period: 'month' | 'all' = 'all') {
    const since = period === 'month' ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : undefined;

    const referrers = await this.prisma.person.findMany({
      where: { referredPeople: { some: since ? { createdAt: { gte: since } } : {} } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        referredPeople: {
          where: { NOT: { email: { endsWith: '@deleted.invalid' } }, ...(since ? { createdAt: { gte: since } } : {}) },
          select: { id: true, firstName: true, lastName: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    // Who each person invited, so admins can open the list and follow them up.
    return referrers
      .map((r) => ({ person: { id: r.id, firstName: r.firstName, lastName: r.lastName }, count: r.referredPeople.length, referred: r.referredPeople }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
  }
}
