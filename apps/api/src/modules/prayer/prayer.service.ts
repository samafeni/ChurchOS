import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrayerStatus } from '@prisma/client';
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

  // Prayer team notification is an n8n workflow (Phase 13, ADR-008) — this
  // records the share so the queue reflects it now, same disclosed pattern
  // as the urgent-request logger.warn above.
  async shareToTeam(id: string) {
    const request = await this.prisma.prayerRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Prayer request not found');

    this.logger.warn(`Prayer request shared to prayer team (id=${id}) — n8n notification not yet wired (Phase 13)`);

    return this.prisma.prayerRequest.update({
      where: { id },
      data: { sharedToPrayerTeamAt: new Date() },
    });
  }
}
