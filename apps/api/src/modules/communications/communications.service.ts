import { BadRequestException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { MessageStatus, NotificationChannel, NotificationType, WaConversationStatus } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { PeopleService } from '../people/people.service';
import { MinistryTeamsService } from '../ministry-teams/ministry-teams.service';
import { CreateBroadcastDto, UpdateTemplateDto } from './dto/communications.dto';
import { SmsService } from '../mail/sms.service';
import { NotificationsService, SEND_SPACING_MS } from '../notifications/notifications.service';
import { alertBus } from '../../common/alerts/alert-bus';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { wantsReminders } from '../daily/community-reminders.service';
import { normalisePhone } from '../../common/validation/phone';

// WhatsApp needs a mobile: UK landlines (01/02/03) are skipped.
const waMobile = (raw: string | null | undefined) => {
  const phone = normalisePhone(raw);
  return phone && !/^\+44[123]/.test(phone) ? phone : null;
};

/** WhatsApp template values can't hold line breaks or long runs of spaces. */
export function waTemplateText(subject: string | null | undefined, body: string): string {
  const text = `${subject ? `${subject.trim()}: ` : ''}${body}`.replace(/\s*\n\s*/g, ' · ').replace(/[\t ]{2,}/g, ' ').trim();
  return text.length > 900 ? `${text.slice(0, 897)}...` : text;
}

@Injectable()
export class CommunicationsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CommunicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PeopleService,
    private readonly ministryTeams: MinistryTeamsService,
    private readonly notifications: NotificationsService,
    private readonly sms: SmsService,
    private readonly whatsapp?: WhatsAppService,
    private readonly config?: ConfigService,
  ) {}

  private get waSid(): string | undefined {
    const sid = this.config?.get<string>('twilio.waAnnouncementSid');
    return sid && /^HX[0-9a-f]{32}$/i.test(sid) ? sid : undefined;
  }

  private get whatsappOn(): boolean {
    return Boolean(this.whatsapp?.isConfigured && this.waSid);
  }

  private draining = false;

  // Picks up any emails still queued from before a restart.
  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    setTimeout(() => void this.drainEmailQueue(), 60_000);
  }

  channels() {
    return { email: true, portal: true, sms: this.sms.isConfigured, whatsapp: this.whatsappOn };
  }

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

  // "Send to Everyone / Teams / Filtered segment / Individual" (§11.12).
  // PORTAL is delivered at once as in-app notifications. EMAIL is queued and
  // sent in the background through the church's Microsoft 365 mailbox,
  // spaced to stay inside its sending limits. Text messages (SMS) are sent
  // the same way once Twilio is set up; "All" then means email, portal and
  // text. Messages to everyone or a segment respect each member's
  // Announcements setting; team and individual messages always go.
  async createBroadcast(dto: CreateBroadcastDto) {
    if (dto.channel === 'SMS' && !this.sms.isConfigured) {
      throw new BadRequestException("Text messages aren't switched on yet (the Twilio details need adding). Send by email or portal for now.");
    }
    if (dto.channel === 'WHATSAPP' && !this.whatsappOn) {
      throw new BadRequestException("WhatsApp broadcasts aren't switched on yet (waiting for Meta to approve the message template). Send by email, portal or text for now.");
    }
    const everyone = await this.resolveRecipients(dto);
    const recipients = everyone.filter((r) => !r.email?.endsWith('@deleted.invalid'));
    const respectPrefs = dto.scope === 'EVERYONE' || dto.scope === 'SEGMENT';
    const channels: NotificationChannel[] =
      dto.channel === 'ALL'
        ? [NotificationChannel.EMAIL, NotificationChannel.PORTAL, ...(this.sms.isConfigured ? [NotificationChannel.SMS] : [])]
        : [dto.channel as NotificationChannel];

    // People who replied STOP to the church WhatsApp number.
    const stopped =
      dto.channel === 'WHATSAPP'
        ? new Set((await this.prisma.waConversation.findMany({ where: { status: WaConversationStatus.OPTED_OUT }, select: { phone: true } })).map((c) => c.phone))
        : new Set<string>();

    const broadcasts = [];
    for (const channel of channels) {
      const seenPhones = new Set<string>();
      const audience = recipients.filter((r) => {
        if (channel === NotificationChannel.EMAIL && !r.email) return false;
        if (channel === NotificationChannel.SMS && !r.phone) return false;
        if (channel === NotificationChannel.WHATSAPP) {
          // A mobile, not opted out, and (for everyone/segment) WhatsApp messages left switched on in Settings.
          const phone = waMobile(r.phone);
          if (!phone || stopped.has(phone) || seenPhones.has(phone)) return false;
          if (respectPrefs && !wantsReminders(r.notificationPreferences)) return false;
          seenPhones.add(phone);
          return true;
        }
        return !respectPrefs || NotificationsService.wants(r.notificationPreferences, NotificationType.ANNOUNCEMENT, channel);
      });
      const isPortal = channel === NotificationChannel.PORTAL;
      const broadcast = await this.prisma.communicationBroadcast.create({
        data: {
          scope: dto.scope,
          channel,
          subject: dto.subject,
          body: dto.body,
          sentAt: isPortal ? new Date() : null,
          recipients: {
            create: audience.map((r) => ({ personId: r.id, status: isPortal ? MessageStatus.DELIVERED : MessageStatus.QUEUED })),
          },
        },
        include: { recipients: true },
      });

      if (isPortal) {
        await this.notifications.notifyPortal(
          audience.map((r) => r.id),
          NotificationType.ANNOUNCEMENT,
          dto.subject ?? 'Announcement',
          dto.body,
        );
      }
      broadcasts.push(broadcast);
    }

    void this.drainEmailQueue();
    return broadcasts;
  }

  // Used by the site itself (event "Send now", new sermons): email + portal
  // to everyone who keeps that kind of message switched on.
  async broadcastToEveryone(subject: string, body: string) {
    return this.createBroadcast({ scope: 'EVERYONE', channel: 'ALL', subject, body } as CreateBroadcastDto);
  }

  // Sends queued broadcast emails (and texts) one at a time. Safe to call any time; only
  // one run is active, and a restart resumes where it stopped.
  async drainEmailQueue(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      for (;;) {
        const batch = await this.prisma.communicationBroadcastRecipient.findMany({
          where: { status: MessageStatus.QUEUED, broadcast: { channel: { in: [NotificationChannel.EMAIL, NotificationChannel.SMS, NotificationChannel.WHATSAPP] } } },
          include: { broadcast: true },
          take: 20,
        });
        if (!batch.length) break;
        const people = await this.people.findLeanForBroadcast({ personIds: batch.map((r) => r.personId) });
        const byId = new Map(people.map((p) => [p.id, p]));
        for (const r of batch) {
          const person = byId.get(r.personId);
          const subject = r.broadcast.subject || 'A message from RCCG Carlisle Prayer Chapel';
          const waPhone = waMobile(person?.phone);
          const ok =
            r.broadcast.channel === NotificationChannel.WHATSAPP
              ? Boolean(waPhone && this.whatsapp && this.waSid) &&
                (await this.whatsapp!.sendTemplate(waPhone!, this.waSid!, { '1': person?.firstName?.trim() || 'friend', '2': waTemplateText(r.broadcast.subject, r.broadcast.body) }))
              : r.broadcast.channel === NotificationChannel.SMS
              ? await this.notifications.sendText(person?.phone, SmsService.withStop(`${subject}: ${r.broadcast.body} - RCCG CPC`), person?.firstName, `broadcast.${r.broadcastId}`, person?.id)
              : person?.email
                ? await this.notifications.sendMessage(person, subject, r.broadcast.body, `broadcast.${r.broadcastId}`)
                : false;
          await this.prisma.communicationBroadcastRecipient.update({
            where: { id: r.id },
            data: { status: ok ? MessageStatus.SENT : MessageStatus.FAILED },
          });
          const left = await this.prisma.communicationBroadcastRecipient.count({ where: { broadcastId: r.broadcastId, status: MessageStatus.QUEUED } });
          if (!left) await this.prisma.communicationBroadcast.update({ where: { id: r.broadcastId }, data: { sentAt: new Date() } });
          await new Promise((res) => setTimeout(res, SEND_SPACING_MS));
        }
      }
    } catch (err) {
      this.logger.error(`Broadcast email queue stopped: ${(err as Error).message}`);
      alertBus.raise('broadcast-queue', 'Broadcast emails stopped sending', 'Some queued broadcast emails were not sent. They resume automatically when the API next restarts, or on the next broadcast.');
    } finally {
      this.draining = false;
    }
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
    // Only what the admin needs to see: never the whole person record.
    const peopleById = new Map(people.map((p) => [p.id, { id: p.id, firstName: p.firstName, lastName: p.lastName, email: p.email, phone: p.phone }]));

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
