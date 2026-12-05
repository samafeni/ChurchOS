import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DonationCategory, DonationSource } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';

// Read-only access to bank transactions and the chart of accounts. Xero
// apps created after 2 March 2026 only accept these granular scopes.
const SCOPES = 'offline_access accounting.banktransactions.read accounting.settings.read';

// The church's income accounts in Xero (Settings > Chart of accounts) and
// the fund each one is. Money received into any other account (sales,
// events, grants, Gift Aid from HMRC) is not counted as giving.
export const XERO_ACCOUNT_FUNDS: Record<string, DonationCategory> = {
  '4000': 'TITHE',
  '4001': 'OFFERING',
  '4002': 'SEED_OF_FAITH',
  '4003': 'WELFARE',
  '4004': 'BUILDING_FUND',
  '4005': 'MISSION_GIVING',
  '4009': 'THANKSGIVING',
};

interface XeroLine {
  LineItemID?: string;
  AccountCode?: string;
  LineAmount?: number;
}
interface XeroBankTransaction {
  BankTransactionID: string;
  Type: string;
  Status: string;
  DateString?: string;
  Date?: string;
  Reference?: string;
  Contact?: { Name?: string };
  LineItems?: XeroLine[];
}

// Turns Xero's received-money lines into giving records (one per line,
// matched by Xero's own IDs so a re-run never double counts).
export function donationsFromXero(txs: XeroBankTransaction[]) {
  const out: { xeroReference: string; category: DonationCategory; amount: number; giftDate: Date; giverName: string | null; bankReference: string | null }[] = [];
  for (const t of txs) {
    if (t.Type !== 'RECEIVE' || t.Status === 'DELETED' || t.Status === 'VOIDED') continue;
    const when = t.DateString ? new Date(`${t.DateString.slice(0, 10)}T12:00:00Z`) : new Date();
    (t.LineItems ?? []).forEach((l, i) => {
      const fund = l.AccountCode ? XERO_ACCOUNT_FUNDS[l.AccountCode] : undefined;
      if (!fund || !l.LineAmount || l.LineAmount <= 0) return;
      out.push({
        xeroReference: `${t.BankTransactionID}:${l.LineItemID ?? i}`,
        category: fund,
        amount: Math.round(l.LineAmount * 100) / 100,
        giftDate: when,
        giverName: t.Contact?.Name ?? null,
        bankReference: t.Reference ?? null,
      });
    });
  }
  return out;
}

// Connects to the church's Xero organisation (OAuth 2.0) and copies the
// money received into the giving accounts, once a day, so the giving
// reports show everything in one place. Needs XERO_CLIENT_ID and
// XERO_CLIENT_SECRET from a Xero app; until then the page says so.
@Injectable()
export class XeroService {
  private readonly logger = new Logger(XeroService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly parishes: ParishesService,
  ) {}

  private get clientId() {
    return process.env.XERO_CLIENT_ID ?? '';
  }
  private get clientSecret() {
    return process.env.XERO_CLIENT_SECRET ?? '';
  }
  get isConfigured() {
    return Boolean(this.clientId && this.clientSecret);
  }
  // Where Xero sends the person back after they approve.
  get redirectUri() {
    return process.env.XERO_REDIRECT_URI ?? `${(this.config.get<string>('frontendUrl') ?? '').replace(/\/$/, '')}/api/giving/xero/callback`;
  }
  private get key() {
    return createHash('sha256').update(`${this.config.get<string>('jwt.refreshSecret')}:xero`).digest();
  }

  async status() {
    const c = await this.prisma.xeroConnection.findFirst();
    return {
      configured: this.isConfigured,
      redirectUri: this.redirectUri,
      connected: !!c,
      organisation: c?.tenantName ?? null,
      lastSyncAt: c?.lastSyncAt ?? null,
      lastSyncSummary: c?.lastSyncSummary ?? null,
    };
  }

  // A signed, 15-minute state value so the callback can't be forged.
  connectUrl() {
    if (!this.isConfigured) throw new BadRequestException('Xero is not set up yet: the Xero app details need adding first.');
    const payload = `${randomBytes(12).toString('base64url')}.${Date.now()}`;
    const state = `${payload}.${this.sign(payload)}`;
    const q = new URLSearchParams({ response_type: 'code', client_id: this.clientId, redirect_uri: this.redirectUri, scope: SCOPES, state });
    return { url: `https://login.xero.com/identity/connect/authorize?${q.toString()}` };
  }

  async callback(code: string, state: string): Promise<string> {
    const [nonce, ts, sig] = (state ?? '').split('.');
    const ok = nonce && ts && sig && this.safeEqual(sig, this.sign(`${nonce}.${ts}`)) && Date.now() - Number(ts) < 15 * 60_000;
    if (!ok || !code) return 'failed';
    try {
      const tokens = await this.token({ grant_type: 'authorization_code', code, redirect_uri: this.redirectUri });
      const res = await fetch('https://api.xero.com/connections', { headers: { Authorization: `Bearer ${tokens.access_token}` } });
      const orgs = (await res.json()) as { tenantId: string; tenantName: string; tenantType: string }[];
      const org = orgs.find((o) => o.tenantType === 'ORGANISATION');
      if (!org) return 'failed';
      await this.prisma.xeroConnection.deleteMany({});
      await this.prisma.xeroConnection.create({ data: { tenantId: org.tenantId, tenantName: org.tenantName, refreshTokenEnc: this.encrypt(tokens.refresh_token) } });
      void this.sync().catch(() => undefined);
      return 'connected';
    } catch (err) {
      this.logger.warn(`Xero connection failed: ${(err as Error).message}`);
      return 'failed';
    }
  }

  async disconnect() {
    await this.prisma.xeroConnection.deleteMany({});
    return { connected: false };
  }

  // Copies money received into the giving accounts: the last 60 days each
  // morning, and back to 6 April last year the first time (so reports and
  // year-to-date totals are complete).
  async sync(days?: number): Promise<string> {
    const c = await this.prisma.xeroConnection.findFirst();
    if (!c || !this.isConfigured) return 'Xero is not connected.';
    if (days === undefined) {
      const imported = await this.prisma.donation.count({ where: { source: DonationSource.XERO_IMPORT, giftDate: { lt: new Date(Date.now() - 61 * 86_400_000) } } });
      const now = new Date();
      const taxYearStart = Date.UTC(now.getUTCFullYear() - (now.getUTCMonth() < 3 || (now.getUTCMonth() === 3 && now.getUTCDate() < 6) ? 2 : 1), 3, 6);
      days = imported ? 60 : Math.ceil((Date.now() - taxYearStart) / 86_400_000);
    }
    let summary: string;
    try {
      const tokens = await this.token({ grant_type: 'refresh_token', refresh_token: this.decrypt(c.refreshTokenEnc) });
      // Xero issues a new refresh token each time; keep it.
      await this.prisma.xeroConnection.update({ where: { id: c.id }, data: { refreshTokenEnc: this.encrypt(tokens.refresh_token) } });
      const since = new Date(Date.now() - days * 86_400_000);
      const where = `Type=="RECEIVE"&&Date>=DateTime(${since.getUTCFullYear()},${since.getUTCMonth() + 1},${since.getUTCDate()})`;
      const all: XeroBankTransaction[] = [];
      for (let page = 1; page <= 100; page++) {
        const res = await fetch(`https://api.xero.com/api.xro/2.0/BankTransactions?where=${encodeURIComponent(where)}&page=${page}`, {
          headers: { Authorization: `Bearer ${tokens.access_token}`, 'xero-tenant-id': c.tenantId, Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`Xero answered ${res.status}`);
        const body = (await res.json()) as { BankTransactions?: XeroBankTransaction[] };
        const batch = body.BankTransactions ?? [];
        all.push(...batch);
        if (batch.length < 100) break;
      }
      const gifts = donationsFromXero(all);
      const parishId = await this.parishes.getActiveParishId();
      let added = 0;
      for (const g of gifts) {
        const exists = await this.prisma.donation.findUnique({ where: { xeroReference: g.xeroReference }, select: { id: true } });
        if (exists) continue;
        await this.prisma.donation.create({
          data: { parishId, source: DonationSource.XERO_IMPORT, confirmedAt: new Date(), ...g },
        });
        added++;
      }
      summary = `${added} new gifts from Xero (${gifts.length} in the last ${days} days).`;
    } catch (err) {
      summary = `Sync failed: ${(err as Error).message}. Try connecting again.`;
      this.logger.warn(`Xero sync: ${summary}`);
    }
    await this.prisma.xeroConnection.update({ where: { id: c.id }, data: { lastSyncAt: new Date(), lastSyncSummary: summary } });
    return summary;
  }

  private async token(params: Record<string, string>): Promise<{ access_token: string; refresh_token: string }> {
    const res = await fetch('https://identity.xero.com/connect/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params).toString(),
    });
    if (!res.ok) throw new Error(`Xero sign-in answered ${res.status}`);
    return (await res.json()) as { access_token: string; refresh_token: string };
  }

  private sign(v: string) {
    return createHmac('sha256', this.key).update(v).digest('base64url');
  }
  private safeEqual(a: string, b: string) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }
  private encrypt(text: string) {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
  }
  private decrypt(blob: string) {
    const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64url'));
    const d = createDecipheriv('aes-256-gcm', this.key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  }
}
