import { ConflictException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { church } from '@churchos/church-config';
import { EventFormat, EventPublishState, EventType, RsvpStatus } from '@prisma/client';
import { londonToUtc } from '../../common/time/london';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CommunicationsService } from '../communications/communications.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { CreateEventRsvpDto } from './dto/create-event-rsvp.dto';
import { PublicCaptureDto } from './dto/public-capture.dto';
import { CreateEventDto, UpdateEventDto, PostponeEventDto } from './dto/admin-event.dto';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/**
 * Next start of a monthly "nth weekday" event (BYSETPOS 1-4, or -1 for the
 * last) that ends after `after`, at the same UK wall-clock time as `from`.
 */
export function nextMonthlyOccurrence(rule: string, from: Date, durationMs: number, after: Date): Date | null {
  const day = DAYS.indexOf(rule.match(/BYDAY=([A-Z]{2})/)?.[1] ?? '');
  const pos = Number(rule.match(/BYSETPOS=(-?\d)/)?.[1]);
  if (day < 0 || !pos) return null;
  const local = new Date(from.getTime() + londonOffsetMs(from)); // UK wall clock, read via UTC getters
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  let y = local.getUTCFullYear();
  let m = local.getUTCMonth();
  for (let i = 0; i < 24; i++) {
    const dates: number[] = [];
    for (let d = 1; d <= new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); d++) {
      if (new Date(Date.UTC(y, m, d)).getUTCDay() === day) dates.push(d);
    }
    const d = pos > 0 ? dates[pos - 1] : dates[dates.length + pos];
    if (d) {
      const start = londonToUtc(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, `${hh}:${mm}`);
      if (start.getTime() + durationMs > after.getTime()) return start;
    }
    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
  }
  return null;
}

/** Same UK date and time next year (or later), ending after `after`. */
/** The next day's occurrence after `now`, at the same UK wall-clock time (across GMT/BST changes). */
export function nextDailyOccurrence(startsAt: Date, endsAt: Date, now: Date): Date {
  const day = 24 * 60 * 60 * 1000;
  const days = Math.max(1, Math.ceil((now.getTime() - endsAt.getTime()) / day));
  const naive = new Date(startsAt.getTime() + days * day);
  return new Date(naive.getTime() + (londonOffsetMs(startsAt) - londonOffsetMs(naive)));
}

export function nextYearlyOccurrence(from: Date, durationMs: number, after: Date): Date {
  const local = new Date(from.getTime() + londonOffsetMs(from));
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
  for (let y = local.getUTCFullYear(); ; y++) {
    const start = londonToUtc(`${y}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`, time);
    if (start.getTime() + durationMs > after.getTime()) return start;
  }
}

@Injectable()
export class EventsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly communications: CommunicationsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** The church's regular events from its config (Limelight's Night Prayers), added once. */
  async onApplicationBootstrap() {
    const list = church.regularEvents ?? [];
    if (!list.length) return;
    try {
      const parish = await this.prisma.parish.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' }, select: { id: true } });
      if (!parish) return;
      for (const e of list) {
        if (await this.prisma.event.findUnique({ where: { id: e.id }, select: { id: true } })) continue; // staff edit it in Admin
        const startsAt = londonToUtc(e.start.date, e.start.time);
        await this.prisma.event.create({
          data: {
            id: e.id, parishId: parish.id, title: e.title, type: e.type as EventType, format: e.format as EventFormat, description: e.description,
            startsAt, endsAt: new Date(startsAt.getTime() + e.minutes * 60_000), venue: e.venue ?? null,
            onlineJoinLink: e.link === 'teams' ? church.teamsLink || null : e.link ?? null,
            isRecurring: true, recurrenceRule: e.rule, publishState: EventPublishState.SCHEDULED, publishedAt: new Date(),
          },
        });
      }
    } catch (err) {
      this.logger.warn(`Could not add the church's regular events: ${(err as Error).message}`);
    }
  }

  private whenText(e: { startsAt: Date; venue: string | null }) {
    const when = e.startsAt.toLocaleString('en-GB', {
      timeZone: 'Europe/London', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
    return `${when}${e.venue ? `, ${e.venue}` : ''}`;
  }

  // Everyone who booked a place: members (email + portal) and guests (email).
  private async tellRsvps(eventId: string, subject: string, body: string) {
    const rsvps = await this.prisma.eventRsvp.findMany({
      where: { eventId },
      include: { person: { select: { id: true, email: true, firstName: true } } },
    });
    const members = rsvps.filter((r) => r.person).map((r) => r.person!);
    this.notifications.deliver(members, { type: NotificationType.EVENT, subject, body, templateKey: 'event.rsvp-update', respectPreferences: false });
    for (const g of rsvps.filter((r) => !r.person && r.guestEmail)) {
      void this.notifications.sendMessage({ email: g.guestEmail!, firstName: g.guestName ?? '' }, subject, body, 'event.rsvp-update');
    }
  }

  // Public/homepage view — anything not still a DRAFT, soonest first. Used
  // by the homepage's "Upcoming Events: next 3 — auto-pulled" section (§6.2)
  // and the public Events page (Phase 9).
  async findUpcomingPublic(limit = 3, type?: EventType) {
    await this.rollWeeklyEventsForward();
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

  // Recurring events are stored as a single row. Once an occurrence has
  // ended, move it on to the next one, keeping the same UK wall-clock time
  // across the GMT/BST changes. Cheap and idempotent, so it runs on reads.
  //  - FREQ=DAILY: Night Prayers
  //  - FREQ=WEEKLY: Sunday services, Wednesday midweek
  //  - FREQ=MONTHLY;BYDAY=SA;BYSETPOS=3  (3rd Saturday, e.g. a monthly outreach)
  //  - FREQ=MONTHLY;BYDAY=SA;BYSETPOS=-1 (last Saturday: Revival Tent)
  //  - FREQ=YEARLY (same date every year: Crossover Service on 31 December)
  async rollWeeklyEventsForward(now = new Date()) {
    const past = await this.prisma.event.findMany({
      where: { isRecurring: true, recurrenceRule: { not: null }, endsAt: { lt: now }, cancelledAt: null },
    });
    for (const event of past) {
      const duration = event.endsAt.getTime() - event.startsAt.getTime();
      let startsAt: Date | null = null;
      if (event.recurrenceRule!.startsWith('FREQ=DAILY')) {
        startsAt = nextDailyOccurrence(event.startsAt, event.endsAt, now);
      } else if (event.recurrenceRule!.startsWith('FREQ=WEEKLY')) {
        const week = 7 * 24 * 60 * 60 * 1000;
        const weeks = Math.ceil((now.getTime() - event.endsAt.getTime()) / week);
        const naive = new Date(event.startsAt.getTime() + weeks * week);
        startsAt = new Date(naive.getTime() + (londonOffsetMs(event.startsAt) - londonOffsetMs(naive)));
      } else if (event.recurrenceRule!.startsWith('FREQ=MONTHLY')) {
        startsAt = nextMonthlyOccurrence(event.recurrenceRule!, event.startsAt, duration, now);
      } else if (event.recurrenceRule!.startsWith('FREQ=YEARLY')) {
        startsAt = nextYearlyOccurrence(event.startsAt, duration, now);
      }
      if (!startsAt) continue;
      await this.prisma.event.update({
        where: { id: event.id },
        data: { startsAt, endsAt: new Date(startsAt.getTime() + duration) },
      });
    }
  }

  async findById(id: string, allowDraft = false) {
    await this.rollWeeklyEventsForward();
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
  // "Send now" also tells the church (email + portal, for everyone who keeps
  // announcements on). Other states only change what the website shows.
  async publish(id: string, publishState: EventPublishState) {
    const before = await this.prisma.event.findUniqueOrThrow({ where: { id } });
    const event = await this.prisma.event.update({ where: { id }, data: { publishState, publishedAt: new Date() } });
    if (publishState === EventPublishState.SENT && before.publishState !== EventPublishState.SENT) {
      const body = `${event.title}\n${this.whenText(event)}${event.description ? `\n\n${event.description}` : ''}\n\nDetails and booking: ${this.notifications.portalUrl.replace(/\/portal$/, '')}/events/${event.id}`;
      await this.communications.broadcastToEveryone(event.title, body);
    }
    return event;
  }

  // "Immediate notification all RSVPs — 3 channels" (§6.6) is Phase 13;
  // this records the cancellation itself.
  async cancel(id: string) {
    const event = await this.prisma.event.update({ where: { id }, data: { cancelledAt: new Date() } });
    await this.tellRsvps(
      id,
      `Cancelled: ${event.title}`,
      `We're sorry, ${event.title} on ${this.whenText(event)} has been cancelled. You had booked a place, so we wanted you to know straight away.`,
    );
    return event;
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
      const moved = await this.prisma.event.update({
        where: { id },
        data: { startsAt: newStart, endsAt: new Date(newStart.getTime() + durationMs) },
      });
      await this.tellRsvps(id, `New date: ${moved.title}`, `${moved.title} has moved to ${this.whenText(moved)}. Your place is kept.${dto.reason ? `\n\n${dto.reason}` : ''}`);
      return moved;
    }

    const event = await this.prisma.event.findUniqueOrThrow({ where: { id } });
    await this.tellRsvps(id, `Postponed: ${event.title}`, `${event.title} has been postponed. We'll let you know the new date. Your place is kept.${dto.reason ? `\n\n${dto.reason}` : ''}`);
    return event;
  }

  async findRsvps(eventId: string) {
    return this.prisma.eventRsvp.findMany({ where: { eventId }, orderBy: { createdAt: 'asc' } });
  }
}

// Offset of UK local time from UTC at the given instant (0 in GMT, 1h in BST).
function londonOffsetMs(at: Date): number {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  const match = part?.match(/GMT([+-]\d+)?/);
  return match?.[1] ? Number(match[1]) * 60 * 60 * 1000 : 0;
}
