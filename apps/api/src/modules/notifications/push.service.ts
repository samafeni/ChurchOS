import { church } from '@churchos/church-config';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import { PrismaService } from '../../database/prisma.service';

export interface PushMessage {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/**
 * Push alerts to the church app on members' phones (Web Push). The keys are
 * made once and kept in the database; each device that turns alerts on is
 * stored, and dead subscriptions are removed when the push service says so.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private keys: { publicKey: string; privateKey: string } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private async vapid() {
    if (this.keys) return this.keys;
    const row = await this.prisma.pushKeys.findUnique({ where: { id: 1 } });
    if (row) return (this.keys = { publicKey: row.publicKey, privateKey: row.privateKey });
    const made = webpush.generateVAPIDKeys();
    const saved = await this.prisma.pushKeys.upsert({ where: { id: 1 }, create: { id: 1, ...made }, update: {} });
    return (this.keys = { publicKey: saved.publicKey, privateKey: saved.privateKey });
  }

  async publicKey(): Promise<string> {
    return (await this.vapid()).publicKey;
  }

  async subscribe(personId: string, sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, userAgent?: string) {
    const endpoint = String(sub?.endpoint ?? '');
    const p256dh = String(sub?.keys?.p256dh ?? '');
    const auth = String(sub?.keys?.auth ?? '');
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth) throw new BadRequestException('That device could not be set up for alerts.');
    await this.prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { personId, endpoint, p256dh, auth, userAgent: userAgent?.slice(0, 300) ?? null },
      update: { personId, p256dh, auth, userAgent: userAgent?.slice(0, 300) ?? null },
    });
    return { ok: true };
  }

  async unsubscribe(personId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { personId, endpoint } });
    return { ok: true };
  }

  async devices(personId: string) {
    return this.prisma.pushSubscription.count({ where: { personId } });
  }

  /** Sends to every device of these people. Never throws. */
  async send(personIds: string[], message: PushMessage): Promise<number> {
    if (!personIds.length) return 0;
    try {
      const subs = await this.prisma.pushSubscription.findMany({ where: { personId: { in: [...new Set(personIds)] } } });
      if (!subs.length) return 0;
      const { publicKey, privateKey } = await this.vapid();
      const subject = `mailto:${this.config.get<string>('graph.sender') || church.email}`;
      const payload = JSON.stringify({ title: message.title.slice(0, 120), body: message.body.slice(0, 300), url: message.url ?? '/portal/notifications', tag: message.tag });
      let sent = 0;
      for (const s of subs) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { vapidDetails: { subject, publicKey, privateKey }, TTL: 6 * 60 * 60 });
          sent++;
          await this.prisma.pushSubscription.update({ where: { id: s.id }, data: { lastUsedAt: new Date() } });
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await this.prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
          else this.logger.warn(`Push failed (${status ?? 'error'})`);
        }
      }
      return sent;
    } catch (err) {
      this.logger.warn(`Push not sent: ${(err as Error).message}`);
      return 0;
    }
  }
}
