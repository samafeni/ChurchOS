import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { church } from '@churchos/church-config';
import { ConfigService } from '@nestjs/config';
import { MessageStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { renderEmailHtml } from './email-html';

export interface OutgoingEmail {
  to: string;
  subject: string;
  /** Plain text only — never HTML, so user-supplied values can't inject markup. */
  body: string;
  templateKey: string;
  personId?: string | null;
}

interface CachedToken {
  value: string;
  expiresAt: number;
}

// Sends email through Microsoft 365 using the Microsoft Graph `sendMail` API
// with an Entra ID app registration (client credentials). No mailbox password
// is stored anywhere; the app's permission should be limited to the sending
// mailbox with an Exchange application access policy.
//
// When Graph isn't configured (local development), sends are logged and
// recorded as FAILED instead of throwing — callers never break because email
// is unavailable.
@Injectable()
export class MailService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MailService.name);
  private token: CachedToken | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  // The church's starting email copies (church-config emailCopies): set once per
  // person, when their record exists, and recorded, so later changes by a Super
  // Admin are never overwritten.
  async onApplicationBootstrap() {
    for (const c of church.emailCopies ?? []) {
      try {
        const key = `email-copies:${c.email.toLowerCase()}`;
        if (await this.prisma.dailyJobRun.findUnique({ where: { job_runDate: { job: key, runDate: 'once' } } })) continue;
        const p = await this.prisma.person.findFirst({ where: { email: { equals: c.email, mode: 'insensitive' } }, select: { id: true, parishId: true, copyEmailsTo: true } });
        if (!p) continue; // try again on the next start
        const copies = [...new Set([...p.copyEmailsTo, ...c.copyTo].map((e) => e.trim().toLowerCase()))].filter(Boolean).slice(0, 3);
        await this.prisma.$transaction([
          this.prisma.person.update({ where: { id: p.id }, data: { copyEmailsTo: copies } }),
          this.prisma.auditLog.create({ data: { parishId: p.parishId, action: 'person.emailCopies', entityType: 'Person', entityId: p.id, beforeJson: { copyEmailsTo: p.copyEmailsTo }, afterJson: { copyEmailsTo: copies, source: 'church-config' } } }),
          this.prisma.dailyJobRun.create({ data: { job: key, runDate: 'once' } }),
        ]);
      } catch (err) {
        this.logger.warn(`Could not set the email copies for ${c.email}: ${(err as Error).message}`);
      }
    }
  }

  get isConfigured(): boolean {
    const g = this.config.get('graph');
    return Boolean(g?.tenantId && g?.clientId && g?.clientSecret && g?.sender);
  }

  /**
   * Replaces {{name}} placeholders. Unknown placeholders become empty. A line
   * built around a link that was passed but is empty (e.g. "Join our WhatsApp
   * community: {{whatsappLink}}" for a church without one) is left out whole.
   */
  static render(template: string, vars: Record<string, string | null | undefined>): string {
    const emptyLink = (key: string) => key.endsWith('Link') && key in vars && !vars[key];
    template = template
      .split('\n')
      .filter((line) => ![...line.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].some((m) => emptyLink(m[1])))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
  }

  /** Never throws: failures are logged and recorded in EmailLog. */
  async send(email: OutgoingEmail): Promise<boolean> {
    let status: MessageStatus = MessageStatus.FAILED;
    try {
      if (!this.isConfigured) {
        this.logger.warn(`Email not configured — "${email.templateKey}" to ${email.to} not sent`);
        return false;
      }
      await this.sendViaGraph(email, await this.copiesFor(email.to));
      status = MessageStatus.SENT;
      return true;
    } catch (err) {
      this.logger.error(`Email "${email.templateKey}" to ${email.to} failed: ${(err as Error).message}`);
      return false;
    } finally {
      await this.prisma.emailLog
        .create({
          data: {
            personId: email.personId ?? null,
            templateKey: email.templateKey,
            subject: email.subject,
            status,
          },
        })
        .catch((e: Error) => this.logger.error(`Could not write EmailLog: ${e.message}`));
    }
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;

    const { tenantId, clientId, clientSecret } = this.config.get('graph');
    const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
    });
    if (!res.ok) throw new Error(`token request failed (${res.status})`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
    return json.access_token;
  }

  /** Extra inboxes this person asked to be copied on (Person.copyEmailsTo). */
  private async copiesFor(to: string): Promise<string[]> {
    const address = String(to ?? '').trim().toLowerCase();
    if (!address) return [];
    const p = await this.prisma.person
      .findFirst({ where: { email: { equals: address, mode: 'insensitive' } }, select: { copyEmailsTo: true } })
      .catch(() => null);
    return [...new Set((p?.copyEmailsTo ?? []).map((e) => e.trim().toLowerCase()))].filter((e) => e && e !== address && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  }

  private async sendViaGraph(email: OutgoingEmail, copies: string[] = []): Promise<void> {
    const sender = this.config.get<string>('graph.sender') ?? '';
    const token = await this.accessToken();
    const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(sender)}/sendMail`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          subject: email.subject,
          // Written as plain text; sent as the church's branded HTML email.
          body: { contentType: 'HTML', content: renderEmailHtml(email.subject, email.body, this.config.get<string>('frontendUrl') ?? '') },
          toRecipients: [{ emailAddress: { address: email.to } }],
          ...(copies.length ? { ccRecipients: copies.map((address) => ({ emailAddress: { address } })) } : {}),
        },
        saveToSentItems: true,
      }),
    });
    if (res.status !== 202) throw new Error(`sendMail failed (${res.status})`);
  }
}
