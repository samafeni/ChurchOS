import { randomBytes } from 'crypto';
import { SmsService } from '../mail/sms.service';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FamilyThanksgiving, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { londonDate, londonToUtc } from '../../common/time/london';
import { normalisePhone } from '../../common/validation/phone';

// The family thanksgiving season: every Sunday from January to March.
export const SEASON = { from: '2027-01-03', to: '2027-03-28' };

// The standard reasons a family gives thanks. "Other" needs a few words.
export const REASONS = {
  NEW_YEAR: 'New Year thanksgiving',
  BIRTHDAY: 'Birthday thanksgiving',
  WEDDING_ANNIVERSARY: 'Wedding anniversary thanksgiving',
  OTHER: 'Other',
} as const;
export type Reason = keyof typeof REASONS;
export const asReason = (r: unknown): Reason => {
  const k = String(r ?? '').toUpperCase().replace(/[\s-]+/g, '_');
  if (k in REASONS) return k as Reason;
  if (/NEW_?YEAR/.test(k)) return 'NEW_YEAR';
  if (/BIRTH/.test(k)) return 'BIRTHDAY';
  if (/WEDDING|ANNIV/.test(k)) return 'WEDDING_ANNIVERSARY';
  return 'OTHER';
};
/** "Birthday thanksgiving" or, for Other, the family's own words. */
export const reasonLabel = (reason: string, note?: string | null) =>
  reason === 'OTHER' || !(reason in REASONS) ? (note?.trim() || 'Other') : `${REASONS[reason as Reason]}${note?.trim() ? ` (${note.trim()})` : ''}`;

type Booking = FamilyThanksgiving;
export type FamilyStage = 'CONFIRM' | 'MONDAY' | 'SATURDAY';

export type BookingSource = 'WHATSAPP' | 'WEBCHAT' | 'PORTAL' | 'STAFF';

export interface BookingInput {
  sunday: string;
  familyName: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  reason?: string | null;
  note?: string | null;
  personId?: string | null;
  familyId?: string | null;
}

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const isSunday = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T12:00:00Z`).getUTCDay() === 0;
export const sundayLabel = (d: string) => {
  const x = new Date(`${d}T12:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) => x.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
  return `${part({ weekday: 'long' })} ${part({ day: 'numeric' })} ${part({ month: 'long' })} ${part({ year: 'numeric' })}`;
};
/** "Odukoya" from a household name like "Odukoya household". */
export const surnameOf = (householdName: string) => householdName.trim().replace(/\s+(household|family|families)$/i, '').replace(/^the\s+/i, '');

/** "The Odukoyas", "odukoya family" and "Odukoya" are the same family. */
export function sameFamily(a: string, b: string): boolean {
  const n = (x: string) => x.trim().toLowerCase().replace(/^the\s+/, '').replace(/\s+(household|family|families)$/, '');
  const [x, y] = [n(a), n(b)];
  return x === y || x === y.replace(/s$/, '') || y === x.replace(/s$/, '');
}

/** "the Odukoya family" from "Odukoya", "Odukoya family" or "The Odukoyas". */
export function familyLabel(name: string): string {
  const n = name.trim().replace(/\s+/g, ' ').replace(/^the\s+/i, '');
  // Names typed in capitals ("KAYODE") are written neatly ("Kayode").
  const neat = n === n.toUpperCase() && /[A-Z]{2}/.test(n) ? n.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) : n;
  return /famil(y|ies)$/i.test(neat) ? neat : `${neat} family`;
}

/**
 * Family thanksgiving: families choose a Sunday between January and March.
 * Requests come in through the WhatsApp and website assistant or the portal,
 * or staff add them by hand. Pastor Sam and the Super Admins get the week's
 * list by 8am every Sunday.
 */
@Injectable()
export class ThanksgivingService {
  private readonly logger = new Logger(ThanksgivingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly sms?: SmsService,
    @Optional() private readonly whatsapp?: WhatsAppService,
  ) {}

  private get site() {
    return (this.config.get<string>('frontendUrl') || 'https://rccgcarlisle.org').replace(/\/$/, '');
  }

  private async parishId() {
    return (await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } })).parishId;
  }

  /** The season's Sundays still to come (today included), with how many families are booked. */
  async sundays(now = new Date(), withNames = false) {
    const today = londonDate(now).date;
    const list: string[] = [];
    for (let d = SEASON.from; d <= SEASON.to; d = addDays(d, 7)) if (d >= today) list.push(d);
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { sunday: { in: list }, cancelledAt: null }, orderBy: { createdAt: 'asc' } });
    return list.map((sunday) => {
      const b = rows.filter((r) => r.sunday === sunday);
      return { sunday, label: sundayLabel(sunday), booked: b.length, ...(withNames ? { families: b } : {}) };
    });
  }

  /**
   * An invitation link for the family's thanksgiving, to share with friends
   * and family (opens WhatsApp in the portal). The link carries the sharer's
   * referral code so new visitors are counted as their invitation.
   */
  async invite(personId: string, staff = false, bookingId?: string, now = new Date()) {
    const today = londonDate(now).date;
    const family = await this.familyOf(personId);
    const booking = await this.prisma.familyThanksgiving.findFirst({
      where: {
        cancelledAt: null,
        sunday: { gte: today },
        ...(bookingId ? { id: bookingId } : {}),
        ...(staff && bookingId ? {} : { OR: [{ personId }, ...(family ? [{ familyId: family.id }] : [])] }),
      },
      orderBy: { sunday: 'asc' },
    });
    if (!booking) throw new BadRequestException('Book your family\'s Sunday first, then invite friends and family.');
    const url = await this.inviteUrl(booking, personId);
    const what = booking.reason !== 'OTHER' && booking.reason in REASONS ? ` for ${REASONS[booking.reason as Reason].replace(/ thanksgiving$/i, '').replace(/^New Year$/, 'the New Year').replace(/^Birthday$/, 'a birthday').replace(/^Wedding anniversary$/, 'our wedding anniversary')}` : '';
    const message = `Hello! 🙏🏾 Our family will be giving thanks to God${what} on ${sundayLabel(booking.sunday)} at RCCG Carlisle Prayer Chapel. We'd love you to come and celebrate with us! The service starts at 10am.\n\nDetails and directions: ${url}\n\n${familyLabel(booking.familyName).replace(/^./, (c) => c.toUpperCase())}`;
    return { url, message, sunday: booking.sunday, label: sundayLabel(booking.sunday) };
  }

  /** The booking's public invitation link (made on first use), crediting `refPersonId`'s referrals. */
  private async inviteUrl(booking: { id: string; inviteCode: string | null }, refPersonId?: string | null) {
    let code = booking.inviteCode;
    if (!code) {
      code = randomBytes(6).toString('base64url');
      await this.prisma.familyThanksgiving.update({ where: { id: booking.id }, data: { inviteCode: code } });
      booking.inviteCode = code;
    }
    const me = refPersonId ? await this.prisma.person.findUnique({ where: { id: refPersonId }, select: { referralCode: true } }) : null;
    return `${this.site}/thanksgiving/${code}${me?.referralCode ? `?ref=${encodeURIComponent(me.referralCode)}` : ''}`;
  }

  /**
   * Tell the family (every adult in the household, or the contact who booked
   * by chat): a confirmation when booked, a reminder on the Monday before and
   * a "see you tomorrow" on the Saturday evening — each with their invitation
   * link. Email, portal and phone alert; text for the first two; WhatsApp when
   * the approved template is set (TWILIO_WA_THANKSGIVING_SID). One message per
   * phone number.
   */
  async notifyFamily(booking: Booking, stage: FamilyStage) {
    const url = await this.inviteUrl(booking, booking.personId);
    const family = familyLabel(booking.familyName);
    const label = sundayLabel(booking.sunday);
    const reason = reasonLabel(booking.reason, booking.note);
    const copy = {
      CONFIRM: {
        subject: `Family thanksgiving booked: ${label}`,
        lead: `Thank you! The ${family} is booked for family thanksgiving on ${label} (${reason}). The service starts at 10am.`,
        sms: `RCCG Carlisle: the ${family} is booked for family thanksgiving on ${label}, 10am. Invite family & friends: ${url}`,
        wa: `your family thanksgiving is booked for ${label}. The service starts at 10am.`,
      },
      MONDAY: {
        subject: `Your family thanksgiving is this Sunday`,
        lead: `Your family thanksgiving is this Sunday, ${label}, at 10am. We're looking forward to celebrating with you!`,
        sms: `RCCG Carlisle: your family thanksgiving is this Sunday, ${label}, 10am. Invite family & friends: ${url}`,
        wa: `your family thanksgiving is this Sunday, ${label}, at 10am. We're looking forward to celebrating with you!`,
      },
      SATURDAY: {
        subject: `See you tomorrow at 10am! 🎉`,
        lead: `See you tomorrow at 10am for your family thanksgiving! 🎉 You don't need to bring anything: just bring your smile and put on your dancing shoes! 💃🏾🕺🏾`,
        sms: '',
        wa: `see you tomorrow at 10am for your family thanksgiving! 🎉 You don't need to bring anything: just bring your smile and put on your dancing shoes! 💃🏾🕺🏾`,
      },
    }[stage];
    // (The email adds "Hi <name>" and the church sign-off.)
    const body = (_first: string) => `${copy.lead}\n\nInvite your family and friends to celebrate with you. Share your invitation: ${url}`;

    // Who: the household's adults, else the person who booked, else the chat contact.
    const people = booking.familyId
      ? await this.prisma.person.findMany({ where: { familyId: booking.familyId }, select: { id: true, firstName: true, email: true, phone: true, notificationPreferences: true } })
      : booking.personId
        ? await this.prisma.person.findMany({ where: { id: booking.personId }, select: { id: true, firstName: true, email: true, phone: true, notificationPreferences: true } })
        : [];
    const phones = new Set<string>();
    let sent = 0;
    for (const p of people) {
      const first = p.firstName?.trim() || 'friend';
      await this.notifications.deliverNow([{ ...p, phone: null } as never], { type: NotificationType.EVENT, templateKey: `thanksgiving.${stage.toLowerCase()}`, respectPreferences: false, subject: copy.subject, body: body(first) });
      const phone = normalisePhone(p.phone);
      if (phone && !phones.has(phone)) {
        phones.add(phone);
        await this.textAndWhatsApp(phone, first, copy.sms, copy.wa, url, p.id, stage);
      }
      sent++;
    }
    // Booked by chat without an account: the contact details they gave.
    if (!people.length) {
      const first = booking.contactName?.trim().split(/\s+/)[0] || 'friend';
      const phone = normalisePhone(booking.phone);
      if (phone) await this.textAndWhatsApp(phone, first, copy.sms, copy.wa, url, null, stage);
      if (booking.email) await this.notifications.sendMessage({ email: booking.email, firstName: first } as never, copy.subject, body(first), `thanksgiving.${stage.toLowerCase()}`).catch(() => undefined);
      sent = phone || booking.email ? 1 : 0;
    }
    return sent;
  }

  private async textAndWhatsApp(phone: string, first: string, sms: string, wa: string, url: string, personId: string | null, stage: FamilyStage) {
    const stopped = await this.prisma.waConversation.findUnique({ where: { phone }, select: { status: true } }).catch(() => null);
    if (sms && this.sms) await this.sms.send({ to: phone, personId, templateKey: `thanksgiving.${stage.toLowerCase()}`, body: sms }).catch(() => undefined);
    const sid: string | undefined = this.config.get('twilio')?.waThanksgivingSid;
    if (sid && this.whatsapp?.isConfigured && stopped?.status !== 'OPTED_OUT') {
      await this.whatsapp.sendTemplate(phone, sid, { '1': first, '2': wa, '3': url }).catch(() => undefined);
    }
  }

  /** Hourly from the daily jobs: Monday (from 9am) and Saturday (from 6pm) reminders. */
  async remindFamilies(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const { date, weekday } = londonDate(now);
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }).format(now)) % 24;
    const due: { stage: FamilyStage; sunday: string } | null =
      weekday === 1 && hour >= 9 ? { stage: 'MONDAY', sunday: addDays(date, 6) } : weekday === 6 && hour >= 18 ? { stage: 'SATURDAY', sunday: addDays(date, 1) } : null;
    if (!due) return 0;
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { cancelledAt: null, sunday: due.sunday } });
    let n = 0;
    for (const r of rows) {
      if (!(await claim(`thanksgiving-${due.stage.toLowerCase()}:${r.id}`))) continue;
      try {
        n += await this.notifyFamily(r, due.stage);
      } catch (err) {
        this.logger.warn(`Thanksgiving ${due.stage} reminder for ${r.familyName} failed: ${(err as Error).message}`);
      }
    }
    return n;
  }

  /** What the public invitation page shows (no contact details or notes). */
  async publicInvite(code: string) {
    const b = await this.prisma.familyThanksgiving.findUnique({ where: { inviteCode: String(code).slice(0, 20) } });
    if (!b || b.cancelledAt) return null;
    return {
      family: familyLabel(b.familyName),
      sunday: b.sunday,
      label: sundayLabel(b.sunday),
      reason: b.reason !== 'OTHER' && b.reason in REASONS ? REASONS[b.reason as Reason] : 'Family thanksgiving',
      startsAt: londonToUtc(b.sunday, '10:00').toISOString(),
    };
  }

  /** Registered households matching a name (surname or household name): names only, for the picker. */
  async families(q: string) {
    const term = String(q ?? '').trim().slice(0, 60);
    if (term.length < 2) return [];
    const rows = await this.prisma.family.findMany({
      where: { members: { some: {} }, OR: [{ householdName: { contains: term, mode: 'insensitive' } }, { members: { some: { lastName: { contains: term, mode: 'insensitive' } } } }] },
      select: { id: true, householdName: true, _count: { select: { members: true, children: true } } },
      orderBy: { householdName: 'asc' },
      take: 8,
    });
    return rows.map((f) => ({ id: f.id, name: familyLabel(surnameOf(f.householdName)), surname: surnameOf(f.householdName), people: f._count.members + f._count.children }));
  }

  /** The household a person belongs to (for "book for my family"). */
  async familyOf(personId: string) {
    const p = await this.prisma.person.findUnique({ where: { id: personId }, select: { family: { select: { id: true, householdName: true } } } });
    return p?.family ? { id: p.family.id, name: familyLabel(surnameOf(p.family.householdName)), surname: surnameOf(p.family.householdName) } : null;
  }

  async book(input: BookingInput, source: BookingSource, createdById: string | null = null, now = new Date()) {
    const sunday = String(input.sunday ?? '').slice(0, 10);
    let familyId = input.familyId || null;
    if (familyId) {
      const fam = await this.prisma.family.findUnique({ where: { id: familyId }, select: { householdName: true } });
      if (!fam) throw new BadRequestException('That family is not on the list.');
      if (!String(input.familyName ?? '').trim()) input = { ...input, familyName: surnameOf(fam.householdName) };
    }
    const familyName = String(input.familyName ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
    if (!isSunday(sunday)) throw new BadRequestException('Please choose a Sunday.');
    if (!familyName) throw new BadRequestException('Please give the family name.');
    const reason = asReason(input.reason);
    const note = input.note?.trim().slice(0, 500) || null;
    if (reason === 'OTHER' && !note) throw new BadRequestException('Please say what the family is thanking God for.');
    const today = londonDate(now).date;
    if (sunday < today) throw new BadRequestException('That Sunday has passed.');
    if (source !== 'STAFF' && (sunday < SEASON.from || sunday > SEASON.to)) throw new BadRequestException('Family thanksgiving Sundays are from January to March 2027.');

    const parishId = await this.parishId();
    if (!familyId && input.personId) {
      // Link to the sender's own household only when it is their family (not a friend's).
      const own = await this.familyOf(input.personId);
      if (own && sameFamily(own.surname, familyName)) familyId = own.id;
    }
    const same = await this.prisma.familyThanksgiving.findFirst({ where: { sunday, cancelledAt: null, OR: [{ familyName: { equals: familyName, mode: 'insensitive' } }, ...(familyId ? [{ familyId }] : [])] } });
    if (same) return { booking: same, already: true };
    // A family moving to another Sunday: their earlier request (same contact) is replaced.
    const phone = normalisePhone(input.phone ?? null);
    if (source !== 'STAFF' && familyId) {
      await this.prisma.familyThanksgiving.updateMany({ where: { cancelledAt: null, sunday: { gte: today }, familyId }, data: { cancelledAt: now } });
    } else if (source !== 'STAFF' && (phone || input.personId)) {
      await this.prisma.familyThanksgiving.updateMany({
        where: { cancelledAt: null, sunday: { gte: today }, familyName: { equals: familyName, mode: 'insensitive' }, OR: [...(phone ? [{ phone }] : []), ...(input.personId ? [{ personId: input.personId }] : [])] },
        data: { cancelledAt: now },
      });
    }
    const booking = await this.prisma.familyThanksgiving.create({
      data: {
        parishId, sunday, familyName,
        contactName: input.contactName?.trim().slice(0, 120) || null,
        phone,
        email: input.email?.trim().toLowerCase().slice(0, 254) || null,
        personId: input.personId ?? null,
        familyId,
        reason,
        note,
        source, createdById,
      },
    });
    if (source !== 'STAFF') {
      const pastors = await this.notifications.superAdmins();
      await this.notifications.notifyPortal(
        pastors.map((p) => p.id),
        NotificationType.ANNOUNCEMENT,
        `Family thanksgiving: ${familyLabel(familyName)}, ${sundayLabel(sunday)}`,
        `${familyLabel(familyName)} would like to give thanks on ${sundayLabel(sunday)}: ${reasonLabel(reason, note)}. Booked through ${source === 'PORTAL' ? 'the portal' : source === 'WHATSAPP' ? 'WhatsApp' : 'the website chat'}.\n\nThe list: ${this.site}/admin/thanksgiving`,
      );
    }
    // Confirmation to the family, with their invitation link (in the background).
    void this.notifyFamily(booking, 'CONFIRM').catch((err) => this.logger.warn(`Thanksgiving confirmation failed: ${(err as Error).message}`));
    return { booking, already: false };
  }

  async list(now = new Date()) {
    const today = londonDate(now).date;
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { cancelledAt: null, sunday: { gte: addDays(today, -35) } }, orderBy: [{ sunday: 'asc' }, { createdAt: 'asc' }] });
    return { season: SEASON, sundays: await this.sundays(now), bookings: rows.map((r) => ({ ...r, label: sundayLabel(r.sunday) })) };
  }

  async move(id: string, sunday: string, change: { reason?: string; note?: string | null } = {}) {
    if (!isSunday(sunday)) throw new BadRequestException('Please choose a Sunday.');
    const row = await this.prisma.familyThanksgiving.findUnique({ where: { id } });
    if (!row || row.cancelledAt) throw new NotFoundException('Not found.');
    const data: { sunday: string; reason?: Reason; note?: string | null } = { sunday };
    if (change.reason !== undefined) data.reason = asReason(change.reason);
    if (change.note !== undefined) data.note = change.note?.trim().slice(0, 500) || null;
    if ((data.reason ?? row.reason) === 'OTHER' && !((data.note !== undefined ? data.note : row.note) ?? '').trim()) throw new BadRequestException('Please say what the family is thanking God for.');
    const updated = await this.prisma.familyThanksgiving.update({ where: { id }, data });
    if (updated.sunday !== row.sunday) void this.notifyFamily(updated, 'CONFIRM').catch((err) => this.logger.warn(`Thanksgiving confirmation failed: ${(err as Error).message}`));
    return updated;
  }

  async cancel(id: string) {
    const row = await this.prisma.familyThanksgiving.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Not found.');
    return this.prisma.familyThanksgiving.update({ where: { id }, data: { cancelledAt: new Date() } });
  }

  async mine(personId: string, now = new Date()) {
    const today = londonDate(now).date;
    const family = await this.familyOf(personId);
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { cancelledAt: null, sunday: { gte: today }, OR: [{ personId }, ...(family ? [{ familyId: family.id }] : [])] }, orderBy: { sunday: 'asc' } });
    return { season: SEASON, family, sundays: await this.sundays(now), bookings: rows.map((r) => ({ ...r, label: sundayLabel(r.sunday) })) };
  }

  /**
   * Every Sunday from 7am (before 8am): today's families, and next Sunday's,
   * to Pastor Sam and all Super Admins (email, portal and app alert).
   */
  async weekly(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const { date, weekday } = londonDate(now);
    if (weekday !== 0) return false;
    const next = addDays(date, 7);
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { cancelledAt: null, sunday: { in: [date, next] } }, orderBy: { createdAt: 'asc' } });
    const todays = rows.filter((r) => r.sunday === date);
    const inSeason = date >= SEASON.from && date <= SEASON.to;
    if (!todays.length && !inSeason) return false;
    if (!(await claim(`thanksgiving-weekly:${date}`))) return false;
    const line = (r: (typeof rows)[number]) => `- ${familyLabel(r.familyName)}${r.contactName ? ` (${r.contactName}${r.phone ? `, ${r.phone}` : ''})` : r.phone ? ` (${r.phone})` : ''}: ${reasonLabel(r.reason, r.note)}`;
    const nexts = rows.filter((r) => r.sunday === next);
    const body = [
      todays.length ? `Giving thanks today, ${sundayLabel(date)}:` : `No family thanksgiving today, ${sundayLabel(date)}.`,
      ...todays.map(line),
      '',
      nexts.length ? `Next Sunday, ${sundayLabel(next)}:` : `Next Sunday (${sundayLabel(next)}): none booked yet.`,
      ...nexts.map(line),
      '',
      `The full list: ${this.site}/admin/thanksgiving`,
    ].join('\n');
    const pastors = await this.notifications.superAdmins();
    await this.notifications.deliverNow(pastors as never, {
      type: NotificationType.ANNOUNCEMENT, templateKey: 'thanksgiving.weekly', respectPreferences: false,
      subject: todays.length ? `Family thanksgiving today: ${todays.map((r) => familyLabel(r.familyName)).join(', ')}` : 'No family thanksgiving today',
      body,
    });
    return true;
  }
}
