import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationType, PrayerStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreatePrayerRequestDto } from './dto/create-prayer-request.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PrayerService {
  private readonly logger = new Logger(PrayerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreatePrayerRequestDto, personId?: string) {
    const prayerRequest = await this.prisma.prayerRequest.create({
      data: {
        personId,
        category: dto.category,
        request: dto.request,
        isUrgent: dto.isUrgent ?? false,
        shareAnonymously: dto.shareAnonymously ?? false,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestPhone: dto.guestPhone,
      },
    });

    // Acknowledge the requester and, if urgent, alert the pastoral team.
    // Fire-and-forget — email problems never block the submission.
    const person = personId
      ? await this.prisma.person.findUnique({ where: { id: personId } })
      : null;
    const replyTo = person?.email ?? dto.guestEmail;
    if (replyTo) {
      void this.notifications.sendPrayerAcknowledgement({
        id: person?.id ?? null,
        email: replyTo,
        firstName: person?.firstName ?? dto.guestName?.split(' ')[0] ?? null,
      });
    }
    if (prayerRequest.isUrgent) {
      this.logger.warn(`Urgent prayer request received (id=${prayerRequest.id})`);
      void this.notifications.sendUrgentPrayerAlert({
        name: person ? `${person.firstName} ${person.lastName}` : dto.guestName,
        email: replyTo,
        phone: person?.phone ?? dto.guestPhone,
        category: String(dto.category ?? ''),
      });
    }

    return prayerRequest;
  }

  async findMine(personId: string) {
    return this.prisma.prayerRequest.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Moves an answered request to the permanent Still Standing list —
  // "monthly encouragement, prayer team intercedes daily" (§13.2) is the
  // n8n side of this, not built until Phase 13.
  async markStillStanding(id: string, personId: string) {
    const request = await this.prisma.prayerRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Prayer request not found');
    if (request.personId !== personId) throw new ForbiddenException('Not your prayer request');

    return this.prisma.prayerRequest.update({
      where: { id },
      data: { isStillStanding: true },
    });
  }

  async findQueue(status?: PrayerStatus) {
    return this.prisma.prayerRequest.findMany({
      where: status ? { status } : {},
      orderBy: [{ isUrgent: 'desc' }, { createdAt: 'desc' }],
      include: { person: { select: { id: true, firstName: true, lastName: true } } },
    });
  }

  async updateStatus(id: string, status: PrayerStatus) {
    const request = await this.prisma.prayerRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Prayer request not found');

    return this.prisma.prayerRequest.update({
      where: { id },
      data: {
        status,
        answeredAt: status === PrayerStatus.ANSWERED ? new Date() : request.answeredAt,
        closedAt: status === PrayerStatus.CLOSED ? new Date() : request.closedAt,
      },
    });
  }

  // Shares the request with the prayer team: every member of a ministry
  // team with "prayer" in its name (email + portal), or the pastoral alert
  // address if there is no such team. The requester's name is left out when
  // they asked to share anonymously.
  async shareToTeam(id: string) {
    const request = await this.prisma.prayerRequest.findUnique({
      where: { id },
      include: { person: { select: { firstName: true, lastName: true } } },
    });
    if (!request) throw new NotFoundException('Prayer request not found');

    const who = request.shareAnonymously
      ? 'Someone in our church family'
      : request.person
        ? `${request.person.firstName} ${request.person.lastName}`
        : request.guestName || 'A visitor';
    const subject = `${request.isUrgent ? 'URGENT ' : ''}Prayer request: ${request.category}`;
    const body = `${who} has asked for prayer (${request.category}):\n\n${request.request}\n\nPlease keep this within the prayer team.`;

    const team = await this.prisma.teamMembership.findMany({
      where: { team: { name: { contains: 'prayer', mode: 'insensitive' } } },
      include: { person: { select: { id: true, email: true, firstName: true } } },
    });
    const people = [...new Map(team.map((m) => [m.person.id, m.person])).values()];
    if (people.length) {
      this.notifications.deliver(people, { type: NotificationType.PRAYER, subject, body, templateKey: 'prayer.team-share', respectPreferences: false });
    } else {
      this.logger.warn('No prayer team found (a ministry team with "prayer" in its name); sending to the pastoral alert address');
      await this.notifications.sendPastoralNote(subject, body);
    }

    return this.prisma.prayerRequest.update({
      where: { id },
      data: { sharedToPrayerTeamAt: new Date() },
    });
  }
}
