import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { MessageStatus, NotificationChannel, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PeopleService } from '../people/people.service';
import { MinistryTeamsService } from '../ministry-teams/ministry-teams.service';
import { CreateBroadcastDto, UpdateTemplateDto } from './dto/communications.dto';

@Injectable()
export class CommunicationsService {
  private readonly logger = new Logger(CommunicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PeopleService,
    private readonly ministryTeams: MinistryTeamsService,
  ) {}

  private async resolveRecipients(dto: CreateBroadcastDto) {
    switch (dto.scope) {
      case 'EVERYONE':
        return this.people.findLeanForBroadcast({});
      case 'TEAM': {
        if (!dto.teamId) throw new BadRequestException('teamId is required for TEAM scope');
        const memberIds = await this.ministryTeams.findMemberIds(dto.teamId);
        return this.people.findLeanForBroadcast({ personIds: memberIds });
      }
      case 'SEGMENT':
        return this.people.findLeanForBroadcast({
          status: dto.segmentFilter?.status as never,
          pastoralStatus: dto.segmentFilter?.pastoralStatus,
        });
      case 'INDIVIDUAL':
        if (!dto.personIds?.length) throw new BadRequestException('personIds is required for INDIVIDUAL scope');
        return this.people.findLeanForBroadcast({ personIds: dto.personIds });
    }
  }

  // "Send to Everyone / Teams / Filtered segment / Individual, via
  // Email/SMS/Portal/All" (§11.12). PORTAL delivers immediately as a real
  // in-app Notification — no external system needed. EMAIL/SMS are queued
  // and logged; the actual send is an n8n/Twilio/SMTP workflow (Phase 13,
  // same disclosed pattern as urgent prayer alerts), not built here.
  async createBroadcast(dto: CreateBroadcastDto) {
    const recipients = await this.resolveRecipients(dto);
    const channels: NotificationChannel[] =
      dto.channel === 'ALL'
        ? [NotificationChannel.EMAIL, NotificationChannel.SMS, NotificationChannel.PORTAL]
        : [dto.channel as NotificationChannel];

    const broadcasts = [];
    for (const channel of channels) {
      const broadcast = await this.prisma.communicationBroadcast.create({
        data: {
          scope: dto.scope,
          channel,
          subject: dto.subject,
          body: dto.body,
          sentAt: channel === NotificationChannel.PORTAL ? new Date() : null,
          recipients: {
            create: recipients.map((r) => ({
              personId: r.id,
              status: channel === NotificationChannel.PORTAL ? MessageStatus.DELIVERED : MessageStatus.QUEUED,
            })),
          },
        },
        include: { recipients: true },
      });

      if (channel === NotificationChannel.PORTAL) {
        await this.prisma.notification.createMany({
          data: recipients.map((r) => ({
            personId: r.id,
            type: NotificationType.ANNOUNCEMENT,
            title: dto.subject ?? 'Announcement',
            body: dto.body,
            channel: NotificationChannel.PORTAL,
          })),
        });
      } else {
        this.logger.warn(
          `Broadcast ${broadcast.id} queued on ${channel} for ${recipients.length} recipients — actual send not yet wired (Phase 13)`,
        );
      }

      broadcasts.push(broadcast);
    }

    return broadcasts;
  }

  async findAllBroadcasts() {
    return this.prisma.communicationBroadcast.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { recipients: true } } },
    });
  }

  // CommunicationBroadcastRecipient only stores personId (no Prisma relation
  // to Person), so recipient names are resolved via PeopleService (ADR-009)
  // rather than a raw join.
  async findBroadcastById(id: string) {
    const broadcast = await this.prisma.communicationBroadcast.findUnique({
      where: { id },
      include: { recipients: true },
    });
    if (!broadcast) throw new NotFoundException('Broadcast not found');

    const people = await this.people.findLeanForBroadcast({ personIds: broadcast.recipients.map((r) => r.personId) });
    const peopleById = new Map(people.map((p) => [p.id, p]));

    return {
      ...broadcast,
      recipients: broadcast.recipients.map((r) => ({ ...r, person: peopleById.get(r.personId) ?? null })),
    };
  }

  async listTemplates() {
    return this.prisma.communicationTemplate.findMany({ orderBy: { key: 'asc' } });
  }

  async updateTemplate(key: string, dto: UpdateTemplateDto) {
    const template = await this.prisma.communicationTemplate.findUnique({ where: { key } });
    if (!template) throw new NotFoundException('Template not found');

    return this.prisma.communicationTemplate.update({
      where: { key },
      data: { subject: dto.subject, body: dto.body, isDefault: false },
    });
  }
}
