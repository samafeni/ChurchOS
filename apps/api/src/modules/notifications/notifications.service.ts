import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  ACCOUNT_SETUP_EMAIL,
  DefaultEmail,
  FAMILY_WELCOME_EMAIL,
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
    });
  }

  // Welcome for the smart family form: includes the household gift code
  // (falls back to the plain welcome once the gift has been collected).
  async sendFamilyWelcome(person: Recipient, giftCode: string, alreadyCollected: boolean): Promise<void> {
    if (alreadyCollected) return this.sendVisitorWelcome(person);
    await this.sendTemplate(FAMILY_WELCOME_EMAIL, person, {
      giftCode,
      whatsappLink: this.config.get<string>('whatsappCommunityLink') ?? '',
    });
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

  async sendUrgentPrayerAlert(details: { name?: string | null; email?: string | null; phone?: string | null; category?: string | null }) {
    const alertTo = this.config.get<string>('pastoralAlertEmail');
    if (!alertTo) {
      this.logger.warn('Urgent prayer request received but PASTORAL_ALERT_EMAIL is not set');
      return;
    }
    await this.sendTemplate(URGENT_PRAYER_ALERT_EMAIL, { email: alertTo, firstName: 'Pastor' }, {
      name: details.name ?? 'Not given',
      email: details.email ?? 'Not given',
      phone: details.phone ?? 'Not given',
      category: details.category ?? 'Not given',
      adminLink: `${this.frontendUrl}/admin/prayer`,
    });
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
