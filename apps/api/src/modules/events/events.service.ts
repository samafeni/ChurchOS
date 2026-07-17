import { Injectable } from '@nestjs/common';
import { EventPublishState, EventType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  // Public/homepage view — anything not still a DRAFT, soonest first. Used
  // by the homepage's "Upcoming Events: next 3 — auto-pulled" section (§6.2)
  // and the public Events page (Phase 9).
  async findUpcomingPublic(limit = 3, type?: EventType) {
    return this.prisma.event.findMany({
      where: {
        publishState: { not: EventPublishState.DRAFT },
        endsAt: { gte: new Date() },
        ...(type ? { type } : {}),
      },
      orderBy: { startsAt: 'asc' },
      take: limit,
    });
  }
}
