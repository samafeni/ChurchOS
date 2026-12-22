import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationType, PrayerStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreatePrayerRequestDto, PrayerUpdateDto } from './dto/create-prayer-request.dto';
import { FollowUpService } from '../followup/follow-up.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PrayerService {
  private readonly logger = new Logger(PrayerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly followUp: FollowUpService,
  ) {}

  // ---- The person who asked gives an update ----------------------------

  async updateMine(id: string, personId: string, dto: PrayerUpdateDto) {
    const request = await this.prisma.prayerRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Prayer request not found');
    if (request.personId !== personId) throw new ForbiddenException('Not your prayer request');
    return this.applyUpdate(request.id, dto);
  }

  async findByToken(token: string) {
    const r = await this.prisma.prayerRequest.findUnique({ where: { updateToken: token } });
    if (!r) throw new NotFoundException('This link is not valid any more.');
    return { category: r.category, request: r.request.length > 160 ? `${r.request.slice(0, 157)}…` : r.request, status: r.status, firstName: r.guestName?.split(' ')[0] ?? null };
  }

  async updateByToken(token: string, dto: PrayerUpdateDto) {
    const r = await this.prisma.prayerRequest.findUnique({ where: { updateToken: token } });
    if (!r) throw new NotFoundException('This link is not valid any more.');
    return this.applyUpdate(r.id, dto);
  }

  private async applyUpdate(id: string, dto: PrayerUpdateDto) {
    const request = await this.prisma.prayerRequest.findUniqueOrThrow({ where: { id }, include: { person: { select: { firstName: true, lastName: true } } } });
    if (request.status === PrayerStatus.CLOSED) throw new BadRequestException('This prayer request has been closed.');
    const now = new Date();
    const answered = dto.state === 'ANSWERED';
    const updated = await this.prisma.prayerRequest.update({
      where: { id },
      data: {
        status: answered ? PrayerStatus.ANSWERED : request.status === PrayerStatus.RECEIVED ? PrayerStatus.PRAYING : request.status,
        answeredAt: answered ? (request.answeredAt ?? now) : request.answeredAt,
        requesterUpdate: dto.note?.trim() || request.requesterUpdate,
        requesterUpdatedAt: now,
        lastCheckInAt: now, // the next check-in is a month from now
      },
    });

    // Let the pastors know (portal only, no extra emails).
    const who = request.shareAnonymously ? 'Someone' : request.person ? `${request.person.firstName} ${request.person.lastName}` : request.guestName || 'A visitor';
    const what = answered ? 'says God has answered their prayer' : dto.state === 'NEWS' ? 'has news about their prayer request' : 'is still praying about their request';
    const admins = await this.notifications.superAdmins();
    await this.notifications.notifyPortal(
      admins.map((a) => a.id),
      NotificationType.PRAYER,
      `${who} ${what}`,
      `${request.category}${dto.note?.trim() ? `: "${dto.note.trim()}"` : ''}`,
    );

    if (answered && request.status !== PrayerStatus.ANSWERED) await this.followUp.promptTestimony(id);
    return updated;
  }

  async create(dto: CreatePrayerRequestDto, personId?: string) {
    // Guests must leave a phone number so the church can follow up.
    if (!personId && !dto.guestPhone) {
      throw new BadRequestException('Please add a phone number so we can follow up with you.');
    }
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
    if (!prayerRequest.isUrgent) {
      // Every request: tell the pastors so they can open it and pray.
      const who = dto.shareAnonymously ? 'Someone (asked to stay anonymous)' : person ? `${person.firstName} ${person.lastName}` : dto.guestName || 'A visitor';
      const preview = dto.request.trim().slice(0, 240);
      void this.notifications
        .alertPastors(`New prayer request: ${dto.category}`, `${who} has asked for prayer.\n\n"${preview}${dto.request.trim().length > 240 ? '…' : ''}"`, `${this.notifications.portalUrl.replace(/\/portal$/, '')}/admin/prayer`, 'PRAYER')
        .catch((err) => this.logger.warn(`Prayer alert failed: ${(err as Error).message}`));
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

    const updated = await this.prisma.prayerRequest.update({
      where: { id },
      data: {
        status,
        answeredAt: status === PrayerStatus.ANSWERED ? new Date() : request.answeredAt,
        closedAt: status === PrayerStatus.CLOSED ? new Date() : request.closedAt,
      },
    });
    // The pastor has started praying: let the person know (once).
    if (status === PrayerStatus.PRAYING && request.status === PrayerStatus.RECEIVED) {
      await this.tellPraying(request).catch((err) => this.logger.warn(`Praying notice failed: ${(err as Error).message}`));
    }
    // Marked answered by the pastors: invite the person to share a testimony.
    if (status === PrayerStatus.ANSWERED && request.status !== PrayerStatus.ANSWERED && request.testimonyPromptCount === 0) {
      await this.followUp.promptTestimony(id);
    }
    return updated;
  }

  private async tellPraying(request: { personId: string | null; guestEmail: string | null; guestName: string | null }) {
    const person = request.personId ? await this.prisma.person.findUnique({ where: { id: request.personId }, select: { id: true, email: true, firstName: true } }) : null;
    const email = person?.email ?? request.guestEmail;
    const firstName = person?.firstName ?? request.guestName?.split(' ')[0] ?? '';
    const body = 'Your prayer request has been received and your pastor is praying for you. "The effectual fervent prayer of a righteous man availeth much." (James 5:16, KJV)';
    if (email) await this.notifications.sendMessage({ id: person?.id ?? null, email, firstName }, 'Your pastor is praying for you', body, 'prayer.praying');
    if (person?.id) await this.notifications.notifyPortal([person.id], 'PRAYER', 'Your pastor is praying for you', body);
  }

  // "Share with prayer team": for now this goes to the Super Admins only
  // (email + portal), as the church asked on 03/12/2026. The requester's name
  // is left out when they asked to share anonymously.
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
    const body = `${who} has asked for prayer (${request.category}):\n\n${request.request}\n\nPlease keep this confidential.`;

    const admins = await this.notifications.superAdmins();
    if (admins.length) {
      this.notifications.deliver(admins, { type: NotificationType.PRAYER, subject, body, templateKey: 'prayer.team-share', respectPreferences: false });
    } else {
      await this.notifications.sendPastoralNote(subject, body);
    }

    return this.prisma.prayerRequest.update({
      where: { id },
      data: { sharedToPrayerTeamAt: new Date() },
    });
  }
}
