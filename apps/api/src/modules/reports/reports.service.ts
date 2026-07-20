import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

function startOfMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async peopleGrowth() {
    const [total, byStatus, byLifecycleStage, byPastoralStatus, newLast30Days] = await Promise.all([
      this.prisma.person.count(),
      this.prisma.person.groupBy({ by: ['status'], _count: true }),
      this.prisma.person.groupBy({ by: ['lifecycleStage'], _count: true }),
      this.prisma.person.groupBy({ by: ['pastoralStatus'], _count: true }),
      this.prisma.person.count({ where: { createdAt: { gte: daysAgo(30) } } }),
    ]);

    return { total, byStatus, byLifecycleStage, byPastoralStatus, newLast30Days };
  }

  async training() {
    const [totalEnrollments, completedEnrollments, abandoned, byCourse] = await Promise.all([
      this.prisma.enrollment.count(),
      this.prisma.enrollment.count({ where: { completedAt: { not: null } } }),
      this.prisma.enrollment.count({ where: { completedAt: null, lastActivityAt: { lt: daysAgo(14) } } }),
      this.prisma.trainingCourse.findMany({
        select: { id: true, name: true, _count: { select: { enrollments: true } } },
      }),
    ]);

    return {
      totalEnrollments,
      completedEnrollments,
      completionRate: totalEnrollments ? completedEnrollments / totalEnrollments : 0,
      abandoned,
      byCourse: byCourse.map((c) => ({ id: c.id, name: c.name, enrolled: c._count.enrollments })),
    };
  }

  async giving() {
    const [totalThisMonth, byCategory, bySource, giftAidEligibleCount, declarationCount] = await Promise.all([
      this.prisma.donation.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: startOfMonth() } } }),
      this.prisma.donation.groupBy({ by: ['category'], _sum: { amount: true } }),
      this.prisma.donation.groupBy({ by: ['source'], _sum: { amount: true } }),
      this.prisma.person.count({ where: { giftAidEligible: true } }),
      this.prisma.giftAidDeclaration.count(),
    ]);

    return {
      totalThisMonth: Number(totalThisMonth._sum.amount ?? 0),
      byCategory: byCategory.map((c) => ({ category: c.category, total: Number(c._sum.amount ?? 0) })),
      bySource: bySource.map((s) => ({ source: s.source, total: Number(s._sum.amount ?? 0) })),
      giftAidEligibleCount,
      declarationCount,
    };
  }

  // No login-timestamp field exists on Person yet, so "portal activity" is
  // approximated via sermon-watch and broadcast engagement — the two things
  // we can actually measure today. A real activity metric would need a
  // lastLoginAt column (a schema change, not built here).
  async engagement() {
    const [activeSermonWatchers, totalBroadcasts, recipientStats] = await Promise.all([
      this.prisma.sermonProgress.groupBy({ by: ['personId'] }).then((rows) => rows.length),
      this.prisma.communicationBroadcast.count(),
      this.prisma.communicationBroadcastRecipient.groupBy({ by: ['status'], _count: true }),
    ]);

    return { activeSermonWatchers, totalBroadcasts, recipientStats };
  }

  async events() {
    const [total, byType, totalRsvps, byRsvpStatus] = await Promise.all([
      this.prisma.event.count(),
      this.prisma.event.groupBy({ by: ['type'], _count: true }),
      this.prisma.eventRsvp.count(),
      this.prisma.eventRsvp.groupBy({ by: ['status'], _count: true }),
    ]);

    return { total, byType, totalRsvps, byRsvpStatus };
  }

  async referrals() {
    const [totalReferred, topReferrers] = await Promise.all([
      this.prisma.person.count({ where: { referredByPersonId: { not: null } } }),
      this.prisma.person.findMany({
        where: { referredPeople: { some: {} } },
        select: { id: true, firstName: true, lastName: true, _count: { select: { referredPeople: true } } },
        orderBy: { referredPeople: { _count: 'desc' } },
        take: 10,
      }),
    ]);

    return {
      totalReferred,
      topReferrers: topReferrers.map((r) => ({
        person: { id: r.id, firstName: r.firstName, lastName: r.lastName },
        count: r._count.referredPeople,
      })),
    };
  }

  async pastoral() {
    const [prayerByStatus, testimonyByStatus, feedbackByStatus, atRiskCount] = await Promise.all([
      this.prisma.prayerRequest.groupBy({ by: ['status'], _count: true }),
      this.prisma.testimony.groupBy({ by: ['status'], _count: true }),
      this.prisma.feedback.groupBy({ by: ['status'], _count: true }),
      this.prisma.person.count({ where: { pastoralStatus: 'AT_RISK' } }),
    ]);

    return { prayerByStatus, testimonyByStatus, feedbackByStatus, atRiskCount };
  }

  // "One PDF, all 7 categories" (§11.15) — the PDF rendering itself needs a
  // library decision beyond this bundle's scope (same gap as annual giving
  // statements, Phase 9); this returns the same data as JSON instead.
  async monthlyPdf() {
    const [peopleGrowth, training, giving, engagement, events, referrals, pastoral] = await Promise.all([
      this.peopleGrowth(),
      this.training(),
      this.giving(),
      this.engagement(),
      this.events(),
      this.referrals(),
      this.pastoral(),
    ]);

    return { generatedAt: new Date(), peopleGrowth, training, giving, engagement, events, referrals, pastoral };
  }
}
