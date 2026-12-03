import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { alertBus } from '../../common/alerts/alert-bus';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from './notifications.service';

const SAME_ALERT_EVERY_MS = 60 * 60 * 1000; // one email per problem per hour
const MAX_PER_HOUR = 10; // and never more than this in total

// Emails the Super Admins (or ALERT_EMAILS) when something goes wrong on
// the server: unexpected errors, a daily job failing, the email queue
// stopping. Each problem is sent at most once an hour so a bad day doesn't
// flood anyone's inbox. No personal data: route, error type and time only.
@Injectable()
export class AlertsService implements OnModuleInit {
  private readonly logger = new Logger(AlertsService.name);
  private readonly lastSent = new Map<string, number>();
  private sentThisHour: number[] = [];

  constructor(
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    alertBus.connect((key, subject, details) => void this.send(key, subject, details));
  }

  async send(key: string, subject: string, details: string, now = Date.now()): Promise<boolean> {
    const last = this.lastSent.get(key);
    if (last && now - last < SAME_ALERT_EVERY_MS) return false;
    this.sentThisHour = this.sentThisHour.filter((t) => now - t < 60 * 60 * 1000);
    if (this.sentThisHour.length >= MAX_PER_HOUR) return false;
    this.lastSent.set(key, now);
    this.sentThisHour.push(now);

    const to = await this.recipients();
    if (!to.length) {
      this.logger.warn(`Alert not emailed (no recipients): ${subject}`);
      return false;
    }
    const when = new Date(now).toLocaleString('en-GB', { timeZone: 'Europe/London' });
    const body = `Something went wrong on the church website.\n\n${subject}\nWhen: ${when} (UK time)\n\n${details}\n\nWhat to do: see docs/runbooks/README.md, section "Something is broken". You will get at most one email an hour about this same problem.`;
    for (const email of to) {
      await this.mail.send({ to: email, subject: `[ChurchOS alert] ${subject}`, body, templateKey: 'ops.alert' });
    }
    return true;
  }

  private async recipients(): Promise<string[]> {
    const configured = this.config.get<string>('alertEmails');
    if (configured) return configured.split(',').map((e) => e.trim()).filter(Boolean);
    return (await this.notifications.superAdmins()).map((a) => a.email);
  }
}
