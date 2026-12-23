import { randomBytes } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WaConversationStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { NotificationsService } from '../notifications/notifications.service';
import { normalisePhone } from '../../common/validation/phone';

export type ReminderKind = 'sunday' | 'midweek';
export type PostKind = ReminderKind | 'celebrations';

const POST_LABEL: Record<PostKind, string> = {
  sunday: "tomorrow's Sunday services",
  midweek: "tonight's Midweek Service",
  celebrations: "today's birthdays and anniversaries",
};
const KEEP_POSTS_DAYS = 30;

/** "Samuel:+447700900001, Pastor Sam:07700 900002" → [{ name, phone }] */
export function parseAdmins(raw: string | undefined): { name: string; phone: string }[] {
  return (raw ?? '')
    .split(',')
    .map((item) => {
      const i = item.lastIndexOf(':');
      const name = (i > 0 ? item.slice(0, i) : '').trim() || 'friend';
      const phone = normalisePhone(i > 0 ? item.slice(i + 1) : item);
      return phone ? { name, phone } : null;
    })
    .filter((a): a is { name: string; phone: string } => a !== null);
}

/** On by default; off only if the person unticked it in their settings. */
export function wantsReminders(prefs: unknown): boolean {
  const p = (prefs as Record<string, string[]> | null) ?? {};
  return (p.SERVICE_REMINDERS ?? ['WHATSAPP']).includes('WHATSAPP');
}

// WhatsApp needs a mobile: UK landlines (01/02/03) are skipped.
const isMobile = (phone: string) => !/^\+44[123]/.test(phone);

// WhatsApp reminders before Sunday (Saturday evening) and the Wednesday
// midweek service:
//  - to every adult on the church records with a mobile (on by default; they
//    can untick it in Settings or reply STOP), and anyone who asked the
//    assistant, with the church's Meta-approved templates;
//  - and, because WhatsApp lets no system post into a community, a
//    ready-made post for the community admins: one tap opens WhatsApp with it
//    filled in, they choose the community and press send.
// Nothing is sent until the templates' Content SIDs are configured.
@Injectable()
export class CommunityRemindersService {
  private readonly logger = new Logger(CommunityRemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly whatsapp: WhatsAppService,
    private readonly notifications: NotificationsService,
  ) {}

  private get site(): string {
    return (this.config.get<string>('frontendUrl') ?? '').replace(/\/$/, '');
  }

  private get teamsLink(): string {
    return this.config.get<string>('churchTeamsLink') || `${this.site}/events`;
  }

  /** Everyone who asked for reminders, one entry per phone; STOP always wins. */
  async recipients(): Promise<{ phone: string; firstName: string }[]> {
    const [people, chats, stopped] = await Promise.all([
      this.prisma.person.findMany({
        where: { phone: { not: null }, isMinor: false, NOT: { email: { endsWith: '@deleted.invalid' } } },
        select: { phone: true, firstName: true, notificationPreferences: true },
      }),
      this.prisma.waConversation.findMany({
        where: { remindersOptIn: true, status: { not: WaConversationStatus.OPTED_OUT } },
        select: { phone: true, contactName: true, profileName: true, person: { select: { firstName: true } } },
      }),
      this.prisma.waConversation.findMany({ where: { status: WaConversationStatus.OPTED_OUT }, select: { phone: true } }),
    ]);
    const blocked = new Set(stopped.map((s) => s.phone));
    const out = new Map<string, string>();
    for (const p of people) {
      const phone = normalisePhone(p.phone);
      if (phone && isMobile(phone) && !blocked.has(phone) && wantsReminders(p.notificationPreferences)) out.set(phone, p.firstName);
    }
    for (const c of chats) {
      if (blocked.has(c.phone) || out.has(c.phone)) continue;
      const name = c.person?.firstName || c.contactName?.split(/\s+/)[0] || c.profileName?.split(/\s+/)[0] || '';
      out.set(c.phone, name);
    }
    return [...out].map(([phone, firstName]) => ({ phone, firstName: firstName?.trim() || 'friend' }));
  }

  /** Sends one reminder round; returns a short summary for the job log. */
  async sendReminders(kind: ReminderKind): Promise<{ members: number; admins: number }> {
    const tw = this.config.get('twilio') ?? {};
    const sid: string | undefined = kind === 'sunday' ? tw.waSundaySid : tw.waMidweekSid;
    let members = 0;
    if (sid && this.whatsapp.isConfigured) {
      for (const r of await this.recipients()) {
        const vars: Record<string, string> = { '1': r.firstName };
        if (kind === 'midweek') vars['2'] = this.teamsLink;
        if (await this.whatsapp.sendTemplate(r.phone, sid, vars)) members++;
      }
    }
    const text = await this.notifications.communityReminderMessage(kind, { site: this.site, teamsLink: this.teamsLink });
    const admins = await this.sendToAdmins(kind, text);
    this.logger.log(`WhatsApp ${kind} reminder: ${members} members, ${admins} admins`);
    return { members, admins };
  }

  /** Saves a post and sends each community admin the link that opens it. */
  async sendToAdmins(kind: PostKind, text: string): Promise<number> {
    const sid: string | undefined = this.config.get('twilio')?.waCommunityPostSid;
    const admins = parseAdmins(this.config.get<string>('whatsappCommunityAdmins'));
    if (!sid || !admins.length || !this.whatsapp.isConfigured) return 0;
    const link = await this.createPost(kind, text);
    let sent = 0;
    for (const a of admins) {
      if (await this.whatsapp.sendTemplate(a.phone, sid, { '1': a.name, '2': POST_LABEL[kind], '3': link })) sent++;
    }
    return sent;
  }

  /** Stores the post; the returned link opens WhatsApp with it filled in. */
  async createPost(kind: PostKind, text: string): Promise<string> {
    const id = randomBytes(12).toString('base64url');
    await this.prisma.communityPost.create({ data: { id, kind, body: text } });
    return `${this.site}/api/community-posts/${id}`;
  }

  async findPost(id: string): Promise<string | null> {
    if (!/^[A-Za-z0-9_-]{16}$/.test(id)) return null;
    const since = new Date(Date.now() - KEEP_POSTS_DAYS * 86_400_000);
    const post = await this.prisma.communityPost.findFirst({ where: { id, createdAt: { gte: since } }, select: { body: true } });
    return post?.body ?? null;
  }

  async purgeOldPosts(now = new Date()) {
    await this.prisma.communityPost.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_POSTS_DAYS * 86_400_000) } } });
  }
}
