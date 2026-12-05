import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DonationCategory, DonationSource, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ReportBankTransferDto } from './dto/admin-giving.dto';
import { normalisePostcode } from '../families/family-match';

export const FUND_LABEL: Record<DonationCategory, string> = {
  TITHE: 'Tithe',
  OFFERING: 'Offering',
  THANKSGIVING: 'Thanksgiving Offering',
  SEED_OF_FAITH: 'Seed of Faith',
  BUILDING_FUND: 'Building Fund',
  MISSION_GIVING: 'Missions',
  WELFARE: 'Welfare',
  SPECIAL_GIVING: 'Special Giving',
  GOOD_WOMEN: 'Good Women',
  SPECIAL_PROJECT: 'Special project',
  GENERAL: 'General funds',
};

const DAY = 86_400_000;
const pounds = (n: Prisma.Decimal | number) => Number(n);

// The UK postcode with its space put back (HMRC wants "CA1 2UE").
export function formatPostcode(raw: string): string {
  const p = normalisePostcode(raw);
  return p.length > 3 ? `${p.slice(0, -3)} ${p.slice(-3)}` : p;
}

// One row of HMRC's Gift Aid schedule (Charities Online), in its column order.
export function hmrcRow(d: { title?: string | null; firstName: string; lastName: string; house: string; postcode: string; date: Date; amount: number }): string[] {
  const dd = String(d.date.getUTCDate()).padStart(2, '0');
  const mm = String(d.date.getUTCMonth() + 1).padStart(2, '0');
  const yy = String(d.date.getUTCFullYear()).slice(2);
  return [
    (d.title ?? '').slice(0, 4),
    d.firstName.slice(0, 35),
    d.lastName.slice(0, 35),
    d.house.slice(0, 40),
    formatPostcode(d.postcode),
    '',
    '',
    `${dd}/${mm}/${yy}`,
    d.amount.toFixed(2),
  ];
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const HMRC_HEADER = ['Title', 'First name or initial', 'Last name', 'House name or number', 'Postcode', 'Aggregated donations', 'Sponsored event', 'Donation date', 'Amount'];

// Giving by bank transfer: the giver tells us on the Give page (with Gift
// Aid if they pay UK tax), Finance confirms it against the bank statement,
// and confirmed Gift Aid gifts go on the HMRC claim. Also the weekly
// giving report, which counts every confirmed gift whatever its source.
@Injectable()
export class BankGivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly notifications: NotificationsService,
  ) {}

  async report(dto: ReportBankTransferDto, personId?: string) {
    if (dto.giftAid && !dto.ukResident) throw new BadRequestException('Gift Aid is only for UK taxpayers.');
    if (dto.giftAid && !(dto.houseNameNumber?.trim() && dto.postcode?.trim())) {
      throw new BadRequestException('For Gift Aid, HMRC needs your house name or number and postcode.');
    }
    const giftDate = new Date(dto.giftDate);
    if (Number.isNaN(giftDate.getTime()) || giftDate.getTime() > Date.now() + DAY) throw new BadRequestException('Please check the date of your gift.');

    const parishId = await this.parishes.getActiveParishId();
    const email = dto.email.trim().toLowerCase();
    const person = personId
      ? { id: personId }
      : await this.prisma.person.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });

    let declarationId: string | undefined;
    if (dto.giftAid) {
      const declaration = await this.prisma.giftAidDeclaration.create({
        data: {
          personId: person?.id,
          email,
          isUkTaxpayer: true,
          title: dto.title?.trim() || null,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          houseNameNumber: dto.houseNameNumber!.trim(),
          homeAddress: dto.homeAddress?.trim() || dto.houseNameNumber!.trim(),
          postcode: formatPostcode(dto.postcode!),
          coversFutureGifts: dto.coversFutureGifts ?? true,
        },
      });
      declarationId = declaration.id;
      if (person) await this.prisma.person.update({ where: { id: person.id }, data: { giftAidEligible: true } });
    }

    const donation = await this.prisma.donation.create({
      data: {
        parishId,
        personId: person?.id,
        category: dto.category,
        amount: dto.amount,
        source: DonationSource.MANUAL_BANK_TRANSFER,
        giverName: `${dto.firstName.trim()} ${dto.lastName.trim()}`,
        giverEmail: email,
        giverPhone: dto.phone,
        giftDate,
        bankReference: dto.bankReference?.trim() || null,
        ukResident: dto.ukResident,
        giftAid: dto.giftAid,
        giftAidDeclarationId: declarationId,
      },
    });

    // Finance sees it in the portal, ready to check against the bank.
    const finance = await this.prisma.person.findMany({
      where: { roles: { some: { role: { in: ['FINANCE_ADMIN', 'SUPER_ADMIN'] } } } },
      select: { id: true },
    });
    await this.notifications.notifyPortal(
      finance.map((f) => f.id),
      NotificationType.GIVING,
      `Bank transfer to confirm: £${dto.amount.toFixed(2)}`,
      `${donation.giverName} says they gave £${dto.amount.toFixed(2)} (${FUND_LABEL[dto.category]}) on ${giftDate.toLocaleDateString('en-GB')}${dto.giftAid ? ', with Gift Aid' : ''}. Confirm it in Admin > Giving.`,
    );
    return { id: donation.id };
  }

  async listReported(status: 'pending' | 'confirmed' | 'all' = 'pending') {
    const where: Prisma.DonationWhereInput = { source: DonationSource.MANUAL_BANK_TRANSFER, giverName: { not: null } };
    if (status === 'pending') Object.assign(where, { confirmedAt: null, rejectedAt: null });
    if (status === 'confirmed') Object.assign(where, { confirmedAt: { not: null } });
    return this.prisma.donation.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 });
  }

  async confirm(id: string, actorId: string, accept: boolean) {
    const d = await this.prisma.donation.findUnique({ where: { id } });
    if (!d) throw new NotFoundException('Gift not found');
    return this.prisma.donation.update({
      where: { id },
      data: accept ? { confirmedAt: new Date(), confirmedById: actorId, rejectedAt: null } : { rejectedAt: new Date(), confirmedAt: null },
    });
  }

  // Confirmed gifts with Gift Aid, not yet claimed, in a date range: the
  // rows for HMRC's Gift Aid schedule.
  async giftAidClaim(from: string, to: string) {
    const start = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T23:59:59Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new BadRequestException('Please choose the dates.');
    const gifts = await this.prisma.donation.findMany({
      where: {
        giftAid: true,
        confirmedAt: { not: null },
        rejectedAt: null,
        giftAidClaimedAt: null,
        giftDate: { gte: start, lte: end },
        giftAidDeclaration: { cancelledAt: null, isUkTaxpayer: true },
      },
      include: { giftAidDeclaration: true },
      orderBy: { giftDate: 'asc' },
    });
    const rows = gifts.map((g) => {
      const dec = g.giftAidDeclaration!;
      return {
        donationId: g.id,
        title: dec.title,
        firstName: dec.firstName ?? g.giverName?.split(' ')[0] ?? '',
        lastName: dec.lastName ?? g.giverName?.split(' ').slice(1).join(' ') ?? '',
        house: dec.houseNameNumber ?? dec.homeAddress,
        postcode: dec.postcode,
        date: g.giftDate ?? g.createdAt,
        amount: pounds(g.amount),
      };
    });
    const total = rows.reduce((t, r) => t + r.amount, 0);
    const csv = [HMRC_HEADER, ...rows.map((r) => hmrcRow(r))].map((line) => line.map(csvCell).join(',')).join('\r\n');
    return { count: rows.length, total, giftAidValue: Math.round(total * 25) / 100, rows, csv };
  }

  async markClaimed(donationIds: string[]) {
    const r = await this.prisma.donation.updateMany({ where: { id: { in: donationIds }, giftAid: true, giftAidClaimedAt: null }, data: { giftAidClaimedAt: new Date() } });
    return { marked: r.count };
  }

  // Confirmed giving per week (Monday to Sunday) and fund, newest first.
  async weeklyReport(weeks = 12, now = new Date()) {
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const from = new Date(monday.getTime() - (weeks - 1) * 7 * DAY);
    const gifts = await this.prisma.donation.findMany({
      where: { confirmedAt: { not: null }, rejectedAt: null, OR: [{ giftDate: { gte: from } }, { giftDate: null, createdAt: { gte: from } }] },
      select: { amount: true, category: true, source: true, giftDate: true, createdAt: true },
    });
    const rows = Array.from({ length: weeks }, (_, i) => {
      const start = new Date(monday.getTime() - i * 7 * DAY);
      return { weekStarting: start.toISOString().slice(0, 10), total: 0, byFund: {} as Record<string, number>, bySource: {} as Record<string, number> };
    });
    for (const g of gifts) {
      const when = (g.giftDate ?? g.createdAt).getTime();
      const i = Math.floor((monday.getTime() + 7 * DAY - 1 - when) / (7 * DAY));
      const row = rows[i];
      if (!row) continue;
      const amt = pounds(g.amount);
      row.total += amt;
      row.byFund[g.category] = (row.byFund[g.category] ?? 0) + amt;
      row.bySource[g.source] = (row.bySource[g.source] ?? 0) + amt;
    }
    const funds = [...new Set(gifts.map((g) => g.category))].sort();
    return { weeks: rows, funds: funds.map((f) => ({ key: f, label: FUND_LABEL[f] })) };
  }
}
