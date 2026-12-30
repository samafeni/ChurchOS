import { ForbiddenException, Injectable, Logger, NotFoundException, OnApplicationBootstrap, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationType } from '@prisma/client';
import { PushService } from './push.service';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../mail/sms.service';
import { staffDomain } from '../../common/auth/staff-roles';
import {
  ACCOUNT_SETUP_EMAIL,
  DefaultEmail,
  FAMILY_WELCOME_EMAIL,
  EMAIL_CHANGE_CONFIRM_EMAIL,
  EMAIL_CHANGED_NOTICE_EMAIL,
  PARTNER_ADDED_EMAIL,
  HOUSEHOLD_PENDING_EMAIL,
  PARTNER_INVITE_EMAIL,
  BIRTHDAY_GREETING_EMAIL,
  BIRTHDAY_GREETING_SMS,
  ANNIVERSARY_GREETING_SMS,
  BIRTHDAY_GREETING_WHATSAPP,
  ANNIVERSARY_GREETING_WHATSAPP,
  CHURCH_FAMILY_CELEBRATION_EMAIL,
  COMMUNITY_CELEBRATION_WHATSAPP,
  ANNIVERSARY_GREETING_EMAIL,
  PASTORS_DIGEST_EMAIL,
  PASSWORD_RESET_EMAIL,
  PRAYER_ACKNOWLEDGE_EMAIL,
  URGENT_PRAYER_ALERT_EMAIL,
  VISITOR_WELCOME_EMAIL,
} from './email-defaults';
import { church } from '@churchos/church-config';

interface Recipient {
  id?: string | null;
  email: string;
  firstName?: string | null;
}

type DeliverTo = Recipient & { id: string; notificationPreferences?: unknown; phone?: string | null };
interface DeliverMessage {
  type: NotificationType;
  subject: string;
  body: string;
  templateKey: string;
  respectPreferences: boolean;
  // A short version for a text message; leave it out for email and portal only.
  sms?: string;
}

// Microsoft 365 allows about 30 emails a minute from one mailbox.
export const SEND_SPACING_MS = 2500;

// What a member gets until they choose otherwise. Follow-up and prayer
// check-ins also go by text once SMS is switched on.
export const DEFAULT_NOTIFICATION_PREFERENCES: Record<string, string[]> = {
  // Texts only go out when a message is sent "also as a text"; members can
  // switch them off in Settings (church notices to members, UK PECR).
  ANNOUNCEMENT: ['EMAIL', 'PORTAL', 'SMS'],
  BIRTHDAY_ANNIVERSARY: ['EMAIL', 'PORTAL', 'SMS'],
  // Not a message type: "Let the church family know about my birthday or
  // anniversary" (on unless the member switches it off).
  SHARE_CELEBRATIONS: ['ON'],
  FOLLOW_UP: ['EMAIL', 'PORTAL', 'SMS'],
  PRAYER: ['EMAIL', 'PORTAL', 'SMS'],
  TRAINING: ['EMAIL', 'PORTAL'],
};

@Injectable()
export class NotificationsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly sms: SmsService,
    @Optional() private readonly push?: PushService,
  ) {}

  // Birthday and anniversary wording, listed in Messages › templates so a
  // Super Admin can edit it. Added once per church database, in that
  // church's own name and pastors (church-config); never overwritten.
  async onApplicationBootstrap() {
    const celebrations: [DefaultEmail, 'SMS' | 'WHATSAPP' | 'EMAIL'][] = [
      [BIRTHDAY_GREETING_SMS, 'SMS'],
      [ANNIVERSARY_GREETING_SMS, 'SMS'],
      [BIRTHDAY_GREETING_WHATSAPP, 'WHATSAPP'],
      [ANNIVERSARY_GREETING_WHATSAPP, 'WHATSAPP'],
      [CHURCH_FAMILY_CELEBRATION_EMAIL, 'EMAIL'],
      [COMMUNITY_CELEBRATION_WHATSAPP, 'WHATSAPP'],
    ];
    for (const [t, channel] of celebrations) {
      await this.prisma.communicationTemplate
        .upsert({
          where: { key: t.key },
          update: {},
          create: { key: t.key, channel: channel as any, subject: t.subject || null, body: t.body, isDefault: true },
        })
        .catch((e) => this.logger.warn(`Couldn't add template ${t.key}: ${e?.message ?? e}`));
    }
  }

  /** The church's WhatsApp community link, or '' where the church has none. */
  private whatsappLink(): string {
    if (!church.whatsappCommunityLink) return '';
    return this.config.get<string>('whatsappCommunityLink') || church.whatsappCommunityLink;
  }

  // Admin-edited wording (isDefault = false) wins; otherwise the built-in text.
  private async resolveTemplate(fallback: DefaultEmail): Promise<{ subject: string; body: string }> {
    const custom = await this.prisma.communicationTemplate
      .findUnique({ where: { key: fallback.key } })
      .catch(() => null);
    if (custom && !custom.isDefault && custom.body.trim()) {
      return { subject: custom.subject || fallback.subject, body: custom.body };
    }
    return { subject: fallback.subject, body: fallback.body };
  }

  private async sendTemplate(template: DefaultEmail, to: Recipient, vars: Record<string, string | null | undefined>) {
    const { subject, body } = await this.resolveTemplate(template);
    const allVars = { firstName: to.firstName || 'friend', ...vars };
    return this.mail.send({
      to: to.email,
      personId: to.id ?? null,
      templateKey: template.key,
      subject: MailService.render(subject, allVars),
      body: MailService.render(body, allVars),
    });
  }

  // Full web address for a page on the site, for use in messages.
  link(path: string): string {
    return `${this.frontendUrl}${path}`;
  }

  private get frontendUrl(): string {
    return (this.config.get<string>('frontendUrl') ?? '').replace(/\/$/, '');
  }

  async sendPasswordResetEmail(person: Recipient, token: string): Promise<void> {
    const resetLink = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.sendTemplate(PASSWORD_RESET_EMAIL, person, { resetLink });
  }

  // "Create an account": a set-password link. Someone who already has a
  // password gets the normal reset email instead (same link, right wording).
  async sendAccountSetupEmail(person: Recipient, token: string, hasPassword: boolean): Promise<void> {
    if (hasPassword) return this.sendPasswordResetEmail(person, token);
    const setupLink = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}&setup=1`;
    await this.sendTemplate(ACCOUNT_SETUP_EMAIL, person, { setupLink });
  }

  async sendVisitorWelcome(person: Recipient): Promise<void> {
    await this.sendTemplate(VISITOR_WELCOME_EMAIL, person, {
      whatsappLink: this.whatsappLink(),
      givingLink: `${this.frontendUrl}/give`,
    });
  }

  // Welcome for the smart family form: includes the household gift code
  // (falls back to the plain welcome once the gift has been collected).
  async sendFamilyWelcome(person: Recipient, giftCode: string, alreadyCollected: boolean): Promise<void> {
    if (alreadyCollected) return this.sendVisitorWelcome(person);
    await this.sendTemplate(FAMILY_WELCOME_EMAIL, person, {
      giftCode,
      whatsappLink: this.whatsappLink(),
      givingLink: `${this.frontendUrl}/give`,
    });
  }

  async sendEmailChangeConfirmation(person: Recipient, newEmail: string, token: string): Promise<void> {
    const confirmLink = `${this.frontendUrl}/confirm-email?token=${encodeURIComponent(token)}`;
    await this.sendTemplate(EMAIL_CHANGE_CONFIRM_EMAIL, { ...person, email: newEmail }, { confirmLink });
  }

  async sendHouseholdPending(person: Recipient, householdSize: number): Promise<void> {
    await this.sendTemplate(HOUSEHOLD_PENDING_EMAIL, person, { householdSize: String(householdSize), loginLink: this.link('/login') });
  }

  async sendPartnerAdded(person: Recipient, inviterName: string): Promise<void> {
    await this.sendTemplate(PARTNER_ADDED_EMAIL, person, { inviterName, setupLink: `${this.frontendUrl}/login` });
  }

  async sendPartnerInvite(person: Recipient, inviterName: string, token: string): Promise<void> {
    await this.sendTemplate(PARTNER_INVITE_EMAIL, person, { inviterName, joinLink: `${this.frontendUrl}/join-household?token=${encodeURIComponent(token)}` });
  }

  async sendEmailChangedNotice(person: Recipient, newEmail: string): Promise<void> {
    await this.sendTemplate(EMAIL_CHANGED_NOTICE_EMAIL, person, { newEmail });
  }

  async sendBirthdayGreeting(to: Recipient): Promise<boolean> {
    return this.sendTemplate(BIRTHDAY_GREETING_EMAIL, to, {});
  }

  async sendAnniversaryGreeting(to: Recipient): Promise<boolean> {
    return this.sendTemplate(ANNIVERSARY_GREETING_EMAIL, to, {});
  }

  // Same wording as the email, for the member's portal notifications.
  async greetingText(kind: 'birthday' | 'anniversary', firstName: string): Promise<{ title: string; body: string }> {
    const { subject, body } = await this.resolveTemplate(kind === 'birthday' ? BIRTHDAY_GREETING_EMAIL : ANNIVERSARY_GREETING_EMAIL);
    const vars = { firstName: firstName || 'friend' };
    return { title: MailService.render(subject, vars), body: MailService.render(body, vars) };
  }

  async sendPastorsDigest(to: string[], date: string, list: string, community = ''): Promise<void> {
    for (const email of to) {
      await this.sendTemplate(PASTORS_DIGEST_EMAIL, { email, firstName: '' }, { date, list, community });
    }
  }

  /** The celebrant's greeting as a text or WhatsApp message (editable templates). */
  async greetingMessage(kind: 'birthday' | 'anniversary', channel: 'sms' | 'whatsapp', firstName: string): Promise<string> {
    const t = channel === 'sms'
      ? kind === 'birthday' ? BIRTHDAY_GREETING_SMS : ANNIVERSARY_GREETING_SMS
      : kind === 'birthday' ? BIRTHDAY_GREETING_WHATSAPP : ANNIVERSARY_GREETING_WHATSAPP;
    const { body } = await this.resolveTemplate(t);
    return MailService.render(body, { firstName: firstName || 'friend' });
  }

  /** The message for the church WhatsApp community, ready to forward. */
  async communityCelebrationMessage(date: string, list: string): Promise<string> {
    const { body } = await this.resolveTemplate(COMMUNITY_CELEBRATION_WHATSAPP);
    return MailService.render(body, { date, list });
  }

  /**
   * "Let's celebrate together today": one email to each registered person
   * who wants church announcements by email, spaced for the mail limits.
   */
  async sendChurchFamilyCelebration(people: DeliverTo[], date: string, list: string): Promise<number> {
    let sent = 0;
    for (const p of people) {
      if (!p.email || p.email.endsWith('@deleted.invalid')) continue;
      if (!NotificationsService.wants(p.notificationPreferences, NotificationType.ANNOUNCEMENT, 'EMAIL')) continue;
      if (await this.sendTemplate(CHURCH_FAMILY_CELEBRATION_EMAIL, p, { date, list, settingsLink: `${this.frontendUrl}/portal/settings` })) sent++;
      await new Promise((r) => setTimeout(r, SEND_SPACING_MS));
    }
    return sent;
  }

  /** Whether a member lets the church family know about their celebrations. */
  static sharesCelebrations(prefs: unknown): boolean {
    const p = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...((prefs as Record<string, string[]> | null) ?? {}) };
    return (p.SHARE_CELEBRATIONS ?? []).includes('ON');
  }

  async sendPrayerAcknowledgement(to: Recipient): Promise<void> {
    await this.sendTemplate(PRAYER_ACKNOWLEDGE_EMAIL, to, {});
  }

  // Super Admins on church email accounts (the lead pastors and Samuel Ejeh).
  async superAdmins(): Promise<{ id: string; email: string; firstName: string }[]> {
    const rows = await this.prisma.person.findMany({
      where: { roles: { some: { role: 'SUPER_ADMIN' } }, email: { endsWith: `@${staffDomain()}`, mode: 'insensitive' } },
      select: { id: true, email: true, firstName: true },
    });
    return rows;
  }

  /**
   * Tell the pastors (Super Admins) about something new waiting for them:
   * an email each and a portal notification. Falls back to the pastoral
   * alert mailbox if no Super Admin is set up.
   */
  async alertPastors(subject: string, body: string, link: string, type: NotificationType = NotificationType.ANNOUNCEMENT) {
    const admins = await this.superAdmins();
    const text = `${body.trim()}\n\nOpen it here: ${link}`;
    if (!admins.length) {
      await this.sendPastoralNote(subject, text);
      return;
    }
    for (const a of admins) {
      await this.mail.send({
        to: a.email,
        personId: a.id,
        templateKey: 'pastor.alert',
        subject,
        body: `Hi ${a.firstName || 'Pastor'},\n\n${text}\n\n${church.name}`,
      });
    }
    await this.notifyPortal(admins.map((a) => a.id), type, subject, body.trim());
  }

  /**
   * Church leaders from Admin upwards: Admins, Ministers in Charge and Super
   * Admins (Super Admin only counts on a church email account).
   */
  async leaders(): Promise<DeliverTo[]> {
    const rows = await this.prisma.person.findMany({
      where: {
        NOT: { email: { endsWith: '@deleted.invalid' } },
        OR: [
          { roles: { some: { role: { in: ['ADMIN', 'MINISTER_IN_CHARGE'] } } } },
          { roles: { some: { role: 'SUPER_ADMIN' } }, email: { endsWith: `@${staffDomain()}`, mode: 'insensitive' } },
        ],
      },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    return rows;
  }

  /**
   * Someone filled in the I'm New form: tell every leader from Admin upwards
   * (email and portal), so someone follows them up. Contact details are for
   * church follow-up only.
   */
  async alertNewVisitor(v: {
    id: string; firstName: string; lastName: string; email?: string | null; phone?: string | null;
    howHeard?: string | null; invitedBy?: { firstName: string; lastName: string } | null; householdSize?: number | null;
  }) {
    const people = await this.leaders();
    if (!people.length) return;
    const lines = [
      `${v.firstName} ${v.lastName} has filled in the I'm New form${v.invitedBy ? `, invited by ${v.invitedBy.firstName} ${v.invitedBy.lastName}` : ''}.`,
      '',
      `Phone: ${v.phone || 'not given'}`,
      `Email: ${v.email || 'not given'}`,
      ...(v.householdSize && v.householdSize > 1 ? [`Coming as a household of ${v.householdSize}`] : []),
      ...(v.howHeard ? [`How they heard about us: ${v.howHeard}`] : []),
      '',
      `Please welcome and follow them up: ${this.frontendUrl}/admin/people/${v.id}`,
    ];
    this.deliver(people, {
      type: NotificationType.FOLLOW_UP,
      subject: v.invitedBy ? `New visitor invited by ${v.invitedBy.firstName}: ${v.firstName} ${v.lastName}` : `New visitor: ${v.firstName} ${v.lastName}`,
      body: lines.join('\n'),
      templateKey: 'visitor.new-leaders',
      respectPreferences: false,
    });
  }

  // Urgent prayer requests go to the Super Admins (falls back to
  // PASTORAL_ALERT_EMAIL if none are set up).
  async sendUrgentPrayerAlert(details: { name?: string | null; email?: string | null; phone?: string | null; category?: string | null }) {
    const vars = {
      name: details.name ?? 'Not given',
      email: details.email ?? 'Not given',
      phone: details.phone ?? 'Not given',
      category: details.category ?? 'Not given',
      adminLink: `${this.frontendUrl}/admin/prayer`,
    };
    const admins = await this.superAdmins();
    if (admins.length) {
      for (const a of admins) await this.sendTemplate(URGENT_PRAYER_ALERT_EMAIL, a, vars);
      return;
    }
    const alertTo = this.config.get<string>('pastoralAlertEmail');
    if (!alertTo) {
      this.logger.warn('Urgent prayer request received but no Super Admin or PASTORAL_ALERT_EMAIL is set');
      return;
    }
    await this.sendTemplate(URGENT_PRAYER_ALERT_EMAIL, { email: alertTo, firstName: 'Pastor' }, vars);
  }

  async findMine(personId: string, unreadOnly?: boolean) {
    return this.prisma.notification.findMany({
      where: { personId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markRead(id: string, personId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.personId !== personId) throw new ForbiddenException('Not your notification');

    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  // ---- Direct messaging (email + portal) --------------------------------

  /** Does this member want this kind of message on this channel? */
  static wants(prefs: unknown, type: string, channel: 'EMAIL' | 'PORTAL' | 'SMS' | 'WHATSAPP'): boolean {
    // A type the member has never set (e.g. one added later) uses the default.
    const p = (prefs as Record<string, string[]> | null) ?? DEFAULT_NOTIFICATION_PREFERENCES;
    return (p[type] ?? DEFAULT_NOTIFICATION_PREFERENCES[type] ?? []).includes(channel);
  }

  /** Texts can be sent (Twilio set up with a sender name or number). */
  get smsEnabled(): boolean {
    return this.sms.isConfigured;
  }

  get portalUrl(): string {
    return `${this.frontendUrl}/portal`;
  }

  /** A plain message written by staff or built by the site, with the church sign-off. */
  async sendMessage(to: Recipient, subject: string, body: string, templateKey: string): Promise<boolean> {
    const text = `Hi {{firstName}},\n\n${body.trim()}\n\n${church.name}\n\nChoose which messages you get: ${this.frontendUrl}/portal/settings`;
    return this.mail.send({
      to: to.email,
      personId: to.id ?? null,
      templateKey,
      subject,
      body: MailService.render(text, { firstName: to.firstName || 'friend' }),
    });
  }

  /** A single text message (when SMS is switched on). */
  async sendText(phone: string | null | undefined, text: string, firstName: string | null | undefined, templateKey: string, personId?: string): Promise<boolean> {
    return this.sms.send({ to: phone, personId: personId ?? null, templateKey, body: MailService.render(text, { firstName: firstName || 'friend' }) });
  }

  /** A note to the pastoral alert mailbox (PASTORAL_ALERT_EMAIL). */
  /** A text to a number (e.g. a family added by staff who isn't on the portal). */
  async textNumber(to: string, body: string, templateKey: string): Promise<boolean> {
    return this.sms.send({ to, body, templateKey });
  }

  /** An email to an address (e.g. a pastor's own mailbox that has no portal account). */
  async emailAddress(to: string, subject: string, body: string, templateKey: string): Promise<void> {
    await this.mail.send({ to, subject, body, templateKey });
  }

  async sendPastoralNote(subject: string, body: string): Promise<void> {
    const to = this.config.get<string>('pastoralAlertEmail');
    if (!to) {
      this.logger.warn(`PASTORAL_ALERT_EMAIL is not set; "${subject}" not sent`);
      return;
    }
    await this.mail.send({ to, subject, body, templateKey: 'pastoral.note' });
  }

  /** In-portal notification for each person. */
  async notifyPortal(personIds: string[], type: NotificationType, title: string, body: string) {
    if (!personIds.length) return;
    await this.prisma.notification.createMany({
      data: personIds.map((personId) => ({ personId, type, title, body, channel: NotificationChannel.PORTAL })),
    });
    // Also a phone alert on devices with the church app's alerts turned on,
    // opening the first link in the message (if it's one of ours).
    if (this.push) {
      const site = (this.config.get<string>('frontendUrl') || '').replace(/\/$/, '');
      const link = site ? body.match(new RegExp(`${site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/[^\\s)]*)`))?.[1] : undefined;
      const text = body.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
      void this.push.send(personIds, { title, body: text, url: link || '/portal/notifications' });
    }
  }

  /**
   * Email + portal to a small group (a few dozen at most), in the background
   * so the admin's click returns at once. Spaced out to stay inside
   * Microsoft 365's sending limits.
   */
  deliver(people: DeliverTo[], message: DeliverMessage): void {
    void this.deliverNow(people, message).catch((err) => this.logger.error(`Delivering "${message.templateKey}" failed: ${(err as Error).message}`));
  }

  /** Same as deliver(), but waits until everything is sent (for daily jobs). */
  async deliverNow(people: DeliverTo[], message: DeliverMessage): Promise<{ email: number; sms: number; portal: number }> {
    const counts = { email: 0, sms: 0, portal: 0 };
    const portalIds = people
      .filter((p) => !message.respectPreferences || NotificationsService.wants(p.notificationPreferences, message.type, 'PORTAL'))
      .map((p) => p.id);
    await this.notifyPortal(portalIds, message.type, message.subject, message.body);
    counts.portal = portalIds.length;
    for (const p of people) {
      if (message.sms && p.phone && (!message.respectPreferences || NotificationsService.wants(p.notificationPreferences, message.type, 'SMS'))) {
        if (await this.sms.send({ to: p.phone, personId: p.id, templateKey: message.templateKey, body: MailService.render(message.sms, { firstName: p.firstName || 'friend' }) })) counts.sms++;
      }
      if (!p.email || p.email.endsWith('@deleted.invalid')) continue;
      if (message.respectPreferences && !NotificationsService.wants(p.notificationPreferences, message.type, 'EMAIL')) continue;
      if (await this.sendMessage(p, message.subject, message.body, message.templateKey)) counts.email++;
      await new Promise((r) => setTimeout(r, SEND_SPACING_MS));
    }
    return counts;
  }

  async getPreferences(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    // New members start with announcements and birthday / wedding
    // anniversary greetings switched on (email and portal) until they
    // choose otherwise.
    return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...((person.notificationPreferences as Record<string, string[]> | null) ?? {}) };
  }

  async updatePreferences(personId: string, preferences: Record<string, string[]>) {
    await this.prisma.person.update({ where: { id: personId }, data: { notificationPreferences: preferences } });
    return preferences;
  }
}
