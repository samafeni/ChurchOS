import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { staffDomain } from '../../common/auth/staff-roles';
import {
  ACCOUNT_SETUP_EMAIL,
  DefaultEmail,
  FAMILY_WELCOME_EMAIL,
  EMAIL_CHANGE_CONFIRM_EMAIL,
  EMAIL_CHANGED_NOTICE_EMAIL,
  PARTNER_ADDED_EMAIL,
  PARTNER_INVITE_EMAIL,
  BIRTHDAY_GREETING_EMAIL,
  ANNIVERSARY_GREETING_EMAIL,
  PASTORS_DIGEST_EMAIL,
  PASSWORD_RESET_EMAIL,
  PRAYER_ACKNOWLEDGE_EMAIL,
  URGENT_PRAYER_ALERT_EMAIL,
  VISITOR_WELCOME_EMAIL,
} from './email-defaults';

interface Recipient {
  id?: string | null;
  email: string;
  firstName?: string | null;
}

// Microsoft 365 allows about 30 emails a minute from one mailbox.
export const SEND_SPACING_MS = 2500;

export const DEFAULT_NOTIFICATION_PREFERENCES: Record<string, string[]> = {
  ANNOUNCEMENT: ['EMAIL', 'PORTAL'],
  BIRTHDAY_ANNIVERSARY: ['EMAIL', 'PORTAL'],
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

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
      whatsappLink: this.config.get<string>('whatsappCommunityLink') ?? '',
      givingLink: `${this.frontendUrl}/give`,
    });
  }

  // Welcome for the smart family form: includes the household gift code
  // (falls back to the plain welcome once the gift has been collected).
  async sendFamilyWelcome(person: Recipient, giftCode: string, alreadyCollected: boolean): Promise<void> {
    if (alreadyCollected) return this.sendVisitorWelcome(person);
    await this.sendTemplate(FAMILY_WELCOME_EMAIL, person, {
      giftCode,
      whatsappLink: this.config.get<string>('whatsappCommunityLink') ?? '',
      givingLink: `${this.frontendUrl}/give`,
    });
  }

  async sendEmailChangeConfirmation(person: Recipient, newEmail: string, token: string): Promise<void> {
    const confirmLink = `${this.frontendUrl}/confirm-email?token=${encodeURIComponent(token)}`;
    await this.sendTemplate(EMAIL_CHANGE_CONFIRM_EMAIL, { ...person, email: newEmail }, { confirmLink });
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

  async sendPastorsDigest(to: string[], date: string, list: string): Promise<void> {
    for (const email of to) {
      await this.sendTemplate(PASTORS_DIGEST_EMAIL, { email, firstName: '' }, { date, list });
    }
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
  static wants(prefs: unknown, type: string, channel: 'EMAIL' | 'PORTAL' | 'SMS'): boolean {
    const p = (prefs as Record<string, string[]> | null) ?? DEFAULT_NOTIFICATION_PREFERENCES;
    return (p[type] ?? []).includes(channel);
  }

  get portalUrl(): string {
    return `${this.frontendUrl}/portal`;
  }

  /** A plain message written by staff or built by the site, with the church sign-off. */
  async sendMessage(to: Recipient, subject: string, body: string, templateKey: string): Promise<boolean> {
    const text = `Hi {{firstName}},\n\n${body.trim()}\n\nRCCG Carlisle Prayer Chapel\n\nChoose which messages you get: ${this.frontendUrl}/portal/settings`;
    return this.mail.send({
      to: to.email,
      personId: to.id ?? null,
      templateKey,
      subject,
      body: MailService.render(text, { firstName: to.firstName || 'friend' }),
    });
  }

  /** A note to the pastoral alert mailbox (PASTORAL_ALERT_EMAIL). */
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
  }

  /**
   * Email + portal to a small group (a few dozen at most), in the background
   * so the admin's click returns at once. Spaced out to stay inside
   * Microsoft 365's sending limits.
   */
  deliver(
    people: (Recipient & { id: string; notificationPreferences?: unknown })[],
    message: { type: NotificationType; subject: string; body: string; templateKey: string; respectPreferences: boolean },
  ): void {
    void (async () => {
      try {
        const portalIds = people
          .filter((p) => !message.respectPreferences || NotificationsService.wants(p.notificationPreferences, message.type, 'PORTAL'))
          .map((p) => p.id);
        await this.notifyPortal(portalIds, message.type, message.subject, message.body);
        for (const p of people) {
          if (!p.email || p.email.endsWith('@deleted.invalid')) continue;
          if (message.respectPreferences && !NotificationsService.wants(p.notificationPreferences, message.type, 'EMAIL')) continue;
          await this.sendMessage(p, message.subject, message.body, message.templateKey);
          await new Promise((r) => setTimeout(r, SEND_SPACING_MS));
        }
      } catch (err) {
        this.logger.error(`Delivering "${message.templateKey}" failed: ${(err as Error).message}`);
      }
    })();
  }

  async getPreferences(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    // New members start with announcements and birthday / wedding
    // anniversary greetings switched on (email and portal) until they
    // choose otherwise.
    return person.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES;
  }

  async updatePreferences(personId: string, preferences: Record<string, string[]>) {
    await this.prisma.person.update({ where: { id: personId }, data: { notificationPreferences: preferences } });
    return preferences;
  }
}
