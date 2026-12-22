import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Sends WhatsApp messages through Twilio. WhatsApp lets a business reply
// freely for 24 hours after the person's last message; outside that window
// only Meta-approved templates can be sent (not used yet).
@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  constructor(private readonly config: ConfigService) {}

  get isConfigured(): boolean {
    const t = this.config.get('twilio');
    return Boolean(t?.accountSid && t?.authToken && t?.whatsappFrom);
  }

  // WhatsApp via Twilio takes up to 1,600 characters per message.
  static split(text: string, max = 1500): string[] {
    const parts: string[] = [];
    let rest = text.trim();
    while (rest.length > max) {
      let cut = rest.lastIndexOf('\n', max);
      if (cut < max * 0.5) cut = rest.lastIndexOf(' ', max);
      if (cut < max * 0.5) cut = max;
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
  }

  /**
   * A Meta-approved template (Twilio Content SID, starts HX), e.g. the
   * birthday greeting. Works outside the 24-hour window. Variables fill
   * {{1}}, {{2}}… in the approved wording.
   */
  async sendTemplate(toE164: string, contentSid: string, variables: Record<string, string>): Promise<boolean> {
    const t = this.config.get('twilio');
    if (!this.isConfigured || !/^HX[0-9a-f]{32}$/i.test(contentSid)) return false;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${t.accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${t.accountSid}:${t.authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: `whatsapp:${toE164}`, From: t.whatsappFrom, ContentSid: contentSid, ContentVariables: JSON.stringify(variables) }).toString(),
    }).catch(() => null);
    if (!res?.ok) this.logger.warn(`WhatsApp template not sent: Twilio answered ${res?.status ?? 'no response'}`);
    return !!res?.ok;
  }

  /** Sends to an E.164 number; returns the Twilio message ids sent. */
  async send(toE164: string, text: string): Promise<string[]> {
    if (!this.isConfigured) {
      this.logger.warn('WhatsApp not configured; message not sent');
      return [];
    }
    const t = this.config.get('twilio');
    const sids: string[] = [];
    for (const body of WhatsAppService.split(text)) {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${t.accountSid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${t.accountSid}:${t.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: `whatsapp:${toE164}`, From: t.whatsappFrom, Body: body }).toString(),
      });
      if (!res.ok) {
        this.logger.warn(`WhatsApp not sent: Twilio answered ${res.status} ${(await res.text()).slice(0, 200)}`);
        break;
      }
      sids.push(((await res.json()) as { sid: string }).sid);
    }
    return sids;
  }
}
