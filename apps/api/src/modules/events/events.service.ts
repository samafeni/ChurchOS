import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EventPublishState, EventType, RsvpStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateEventRsvpDto } from './dto/create-event-rsvp.dto';
import { PublicCaptureDto } from './dto/public-capture.dto';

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

  async findByIdPublic(id: string) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event || event.publishState === EventPublishState.DRAFT) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  // Capacity + waitlist (§10.6): confirmed if there's room, waitlisted if
  // the event allows it and is full, otherwise rejected — an event with no
  // waitlist and no room genuinely has nowhere to put another RSVP.
  async rsvp(eventId: string, dto: CreateEventRsvpDto, personId?: string) {
    const event = await this.findByIdPublic(eventId);

    let status: RsvpStatus = RsvpStatus.CONFIRMED;
    if (event.capacity != null) {
      const existing = await this.prisma.eventRsvp.findMany({
        where: { eventId, status: RsvpStatus.CONFIRMED },
      });
      const attendeeCount = existing.reduce((sum, r) => sum + 1 + r.guestCount, 0);
      const thisRsvpCount = 1 + dto.guestCount;

      if (attendeeCount + thisRsvpCount > event.capacity) {
        if (!event.waitlistEnabled) {
          throw new ConflictException('This event is full');
        }
        status = RsvpStatus.WAITLISTED;
      }
    }

    return this.prisma.eventRsvp.create({
      data: {
        eventId,
        personId,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestCount: dto.guestCount,
        status,
      },
    });
  }

  // Online pre-capture (§6.6): name + email before a Teams link is shown —
  // this is what "shows" it, by handing back onlineJoinLink once captured.
  async publicCapture(dto: PublicCaptureDto) {
    const event = await this.findByIdPublic(dto.eventId);

    await this.prisma.eventRsvp.create({
      data: {
        eventId: event.id,
        guestName: dto.name,
        guestEmail: dto.email,
        guestCount: 0,
        status: RsvpStatus.CONFIRMED,
      },
    });

    return { onlineJoinLink: event.onlineJoinLink };
  }
}
