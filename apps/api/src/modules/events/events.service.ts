import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EventPublishState, EventType, RsvpStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CreateEventRsvpDto } from './dto/create-event-rsvp.dto';
import { PublicCaptureDto } from './dto/public-capture.dto';
import { CreateEventDto, UpdateEventDto, PostponeEventDto } from './dto/admin-event.dto';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
  ) {}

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

  async findById(id: string, allowDraft = false) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event || (!allowDraft && event.publishState === EventPublishState.DRAFT)) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  // Capacity + waitlist (§10.6): confirmed if there's room, waitlisted if
  // the event allows it and is full, otherwise rejected — an event with no
  // waitlist and no room genuinely has nowhere to put another RSVP.
  async rsvp(eventId: string, dto: CreateEventRsvpDto, personId?: string) {
    const event = await this.findById(eventId);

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
    const event = await this.findById(dto.eventId);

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

  // §11.7 — the "7-step wizard" collapses to one create call; publishState
  // captures which of "Send now / Schedule / Website only / Draft" the
  // admin picked at the end.
  async findAllAdmin() {
    return this.prisma.event.findMany({ orderBy: { startsAt: 'desc' }, include: { _count: { select: { rsvps: true } } } });
  }

  async createAdmin(dto: CreateEventDto) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.event.create({
      data: {
        parishId,
        title: dto.title,
        type: dto.type,
        format: dto.format,
        description: dto.description,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        venue: dto.venue,
        onlineJoinLink: dto.onlineJoinLink,
        thumbnailUrl: dto.thumbnailUrl,
        capacity: dto.capacity,
        waitlistEnabled: dto.waitlistEnabled ?? false,
        requiresPreCapture: dto.requiresPreCapture ?? false,
        publishState: dto.publishState ?? EventPublishState.DRAFT,
      },
    });
  }

  async updateAdmin(id: string, dto: UpdateEventDto) {
    return this.prisma.event.update({
      where: { id },
      data: {
        ...dto,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      },
    });
  }

  // "Send now / Schedule / Website only / Draft" (§11.7) — the actual
  // email/SMS/social dispatch on publish is Phase 13 (n8n); this just
  // flips the state that dispatch would key off of.
  async publish(id: string, publishState: EventPublishState) {
    return this.prisma.event.update({ where: { id }, data: { publishState, publishedAt: new Date() } });
  }

  // "Immediate notification all RSVPs — 3 channels" (§6.6) is Phase 13;
  // this records the cancellation itself.
  async cancel(id: string) {
    return this.prisma.event.update({ where: { id }, data: { cancelledAt: new Date() } });
  }

  // "RSVPs transferred automatically" (§6.6) — since RSVPs live on the same
  // Event row (not duplicated to a new one), transfer is implicit: moving
  // startsAt/endsAt IS moving the RSVPs with it. The postponement log is
  // what's explicit here.
  async postpone(id: string, dto: PostponeEventDto) {
    await this.prisma.eventPostponement.create({
      data: {
        eventId: id,
        reason: dto.reason,
        newDate: dto.newDate ? new Date(dto.newDate) : undefined,
        isTbc: dto.isTbc ?? false,
      },
    });

    if (dto.newDate && !dto.isTbc) {
      const event = await this.prisma.event.findUniqueOrThrow({ where: { id } });
      const durationMs = event.endsAt.getTime() - event.startsAt.getTime();
      const newStart = new Date(dto.newDate);
      return this.prisma.event.update({
        where: { id },
        data: { startsAt: newStart, endsAt: new Date(newStart.getTime() + durationMs) },
      });
    }

    return this.prisma.event.findUniqueOrThrow({ where: { id } });
  }

  async findRsvps(eventId: string) {
    return this.prisma.eventRsvp.findMany({ where: { eventId }, orderBy: { createdAt: 'asc' } });
  }
}
