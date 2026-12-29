import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessageStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { normalisePhone } from '../../common/validation/phone';
import { church } from '@churchos/church-config';

export interface OutgoingSms {
  to: string | null | undefined;
  body: string;
  templateKey: string;
  personId?: string | null;
}

// Text messages through Twilio's REST API. Switched on simply by adding
// TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_PHONE_NUMBER (a number,
// or an approved sender name such as the church's codes.smsSender). Until then every text is
// skipped quietly and email and portal carry on as normal.
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  get isConfigured(): boolean {
    const t = this.config.get('twilio');
    return Boolean(t?.accountSid && t?.authToken && SmsService.sender(t));
  }

  /** "RCCGCPC" (one-way sender name) if set, otherwise the church's Twilio number. */
  static sender(t: { senderId?: string; phoneNumber?: string } | undefined): string | null {
    const id = t?.senderId?.trim();
    if (id && /^(?=.*[A-Za-z])[A-Za-z0-9 ]{1,11}$/.test(id)) return id;
    return t?.phoneNumber?.trim() || null;
  }

  // Texts are kept to one or two SMS segments: about 300 characters.
  static fit(text: string): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    return clean.length <= 300 ? clean : `${clean.slice(0, 297).trimEnd()}…`;
  }

  /** A notice text that ends with how to stop texts, still within ~300 characters. */
  static withStop(text: string): string {
    const stop = ` Stop texts: ${church.domain}/portal/settings`;
    const clean = text.replace(/\s+/g, ' ').trim();
    const room = 300 - stop.length;
    return (clean.length <= room ? clean : `${clean.slice(0, room - 1).trimEnd()}…`) + stop;
  }

  async send(sms: OutgoingSms): Promise<boolean> {
    const to = normalisePhone(sms.to);
    if (!to || !this.isConfigured) return false;
    const body = SmsService.fit(sms.body);
    // One phone, one copy: if this exact text already went to this number in
    // the last 6 hours (several people on the portal sharing a number), skip it.
    const already = await this.prisma.smsLog.findFirst({
      where: { to, body, status: { in: [MessageStatus.QUEUED, MessageStatus.SENT] }, createdAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) } },
      select: { id: true },
    });
    if (already) return true;
    const log = await this.prisma.smsLog.create({ data: { personId: sms.personId ?? null, templateKey: sms.templateKey, body, to, status: MessageStatus.QUEUED } });
    const t = this.config.get('twilio');
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${t.accountSid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${t.accountSid}:${t.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: to, From: SmsService.sender(t)!, Body: body }).toString(),
      });
      const ok = res.ok;
      if (!ok) this.logger.warn(`SMS "${sms.templateKey}" not sent: Twilio answered ${res.status}`);
      await this.prisma.smsLog.update({ where: { id: log.id }, data: { status: ok ? MessageStatus.SENT : MessageStatus.FAILED } });
      return ok;
    } catch (err) {
      this.logger.warn(`SMS "${sms.templateKey}" failed: ${(err as Error).message}`);
      await this.prisma.smsLog.update({ where: { id: log.id }, data: { status: MessageStatus.FAILED } });
      return false;
    }
  }
}
