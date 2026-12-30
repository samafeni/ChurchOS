import { randomBytes } from 'crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { londonDate, londonToUtc } from '../../common/time/london';
import { normalisePhone } from '../../common/validation/phone';
import { church } from '@churchos/church-config';

// The family thanksgiving season: every Sunday from January to March (church-config).
export const SEASON = { from: church.thanksgiving.from, to: church.thanksgiving.to };

// "09:45" -> "9:45am", "10:00" -> "10am" (the Sunday service start, from church-config qa.sunday).
export const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
};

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

export type BookingSource = 'WEBCHAT' | 'PORTAL' | 'STAFF';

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
 * Requests come in through the website assistant or the portal,
 * or staff add them by hand. The senior pastor and the Super Admins get the week's
 * list by 8am every Sunday.
 */
@Injectable()
export class ThanksgivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  private get site() {
    return (this.config.get<string>('frontendUrl') || church.siteUrl).replace(/\/$/, '');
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
    let code = booking.inviteCode;
    if (!code) {
      code = randomBytes(6).toString('base64url');
      await this.prisma.familyThanksgiving.update({ where: { id: booking.id }, data: { inviteCode: code } });
    }
    const me = await this.prisma.person.findUnique({ where: { id: personId }, select: { referralCode: true } });
    const url = `${this.site}/thanksgiving/${code}${me?.referralCode ? `?ref=${encodeURIComponent(me.referralCode)}` : ''}`;
    const what = booking.reason !== 'OTHER' && booking.reason in REASONS ? ` for ${REASONS[booking.reason as Reason].replace(/ thanksgiving$/i, '').replace(/^New Year$/, 'the New Year').replace(/^Birthday$/, 'a birthday').replace(/^Wedding anniversary$/, 'our wedding anniversary')}` : '';
    const message = `Hello! 🙏🏾 Our family will be giving thanks to God${what} on ${sundayLabel(booking.sunday)} at ${church.name}. We'd love you to come and celebrate with us! The service starts at ${clock(church.qa.sunday.time)}.\n\nDetails and directions: ${url}\n\n${familyLabel(booking.familyName).replace(/^./, (c) => c.toUpperCase())}`;
    return { url, message, sunday: booking.sunday, label: sundayLabel(booking.sunday) };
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
      startsAt: londonToUtc(b.sunday, church.qa.sunday.time).toISOString(),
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
      const pastors = await this.pastors();
      await this.notifications.notifyPortal(
        pastors.map((p) => p.id),
        NotificationType.ANNOUNCEMENT,
        `Family thanksgiving: ${familyLabel(familyName)}, ${sundayLabel(sunday)}`,
        `${familyLabel(familyName)} would like to give thanks on ${sundayLabel(sunday)}: ${reasonLabel(reason, note)}. Booked through ${source === 'PORTAL' ? 'the portal' : 'the website chat'}.\n\nThe list: ${this.site}/admin/thanksgiving`,
      );
    }
    await this.tellFamily(booking, 'booked', now).catch(() => undefined);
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
    if (updated.sunday !== row.sunday) await this.tellFamily(updated, 'moved').catch(() => undefined);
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
   * to the senior pastor and all Super Admins (email, portal and app alert).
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
    const pastors = await this.pastors();
    const subject = todays.length ? `Family thanksgiving today: ${todays.map((r) => familyLabel(r.familyName)).join(', ')}` : 'No family thanksgiving today';
    await this.notifications.deliverNow(pastors as never, { type: NotificationType.ANNOUNCEMENT, templateKey: 'thanksgiving.weekly', respectPreferences: false, subject, body });
    // Every listed pastor address gets the email, also one that isn't the main email on a portal account.
    // Addresses already reached: each recipient's email and the copies it carries (Person.copyEmailsTo).
    const mains = new Set(pastors.flatMap((p) => [p.email, ...(p.copyEmailsTo ?? [])].map((e) => e.toLowerCase())));
    for (const to of this.pastorEmails()) if (!mains.has(to)) await this.notifications.emailAddress(to, subject, body, 'thanksgiving.weekly');
    return true;
  }

  private pastorEmails(): string[] {
    return [...new Set(church.thanksgiving.pastorEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  }

  /**
   * The pastors (church-config thanksgiving.pastorEmails, matched by sign-in or
   * alternative email) who have a portal account, and every Super Admin, each once.
   */
  private async pastors(): Promise<{ id: string; email: string; firstName: string; copyEmailsTo?: string[] }[]> {
    const emails = this.pastorEmails();
    const [admins, found] = await Promise.all([
      this.notifications.superAdmins(),
      this.prisma.person.findMany({
        where: { OR: [{ email: { in: emails, mode: 'insensitive' } }, { alternativeEmails: { hasSome: emails } }], NOT: { email: { endsWith: '@deleted.invalid' } } },
        select: { id: true, email: true, firstName: true, copyEmailsTo: true },
      }),
    ]);
    // Pastors first; a pastor who is also a Super Admin keeps their email copies.
    const byId = new Map([...admins, ...found].map((p) => [p.id, p]));
    return [...new Set([...found, ...admins].map((p) => p.id))].map((id) => byId.get(id)!);
  }

  // ── Messages to the family ────────────────────────────────────────────────

  /**
   * Reminders to families (daily job, from 7am every 10 minutes):
   * the Monday before their Sunday (from 10am) and "see you tomorrow" on the
   * Saturday evening (from 6pm), each once per booking.
   */
  async familyReminders(claim: (key: string) => Promise<boolean>, now = new Date()) {
    const { date, weekday } = londonDate(now);
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(now));
    const kind = weekday === 1 && hour >= 10 ? 'week' : weekday === 6 && hour >= 18 ? 'tomorrow' : null;
    if (!kind) return 0;
    const sunday = addDays(date, kind === 'week' ? 6 : 1);
    const rows = await this.prisma.familyThanksgiving.findMany({ where: { cancelledAt: null, sunday } });
    let sent = 0;
    for (const b of rows) {
      // Just booked? Their confirmation is enough.
      if (now.getTime() - new Date(b.createdAt).getTime() < 12 * 3600_000) continue;
      if (!(await claim(`thanksgiving-${kind}:${b.id}`))) continue;
      sent += await this.tellFamily(b, kind, now);
    }
    return sent;
  }

  /** The adults in the booking family on the portal: the person who booked and the household's adults. */
  private async familyPeople(b: { personId: string | null; familyId: string | null }) {
    const adult = new Date();
    adult.setFullYear(adult.getFullYear() - 18);
    const OR = [...(b.personId ? [{ id: b.personId }] : []), ...(b.familyId ? [{ familyId: b.familyId }] : [])];
    if (!OR.length) return [];
    return this.prisma.person.findMany({
      where: { OR, isMinor: false, NOT: { email: { endsWith: '@deleted.invalid' } }, AND: [{ OR: [{ dateOfBirth: null }, { dateOfBirth: { lte: adult } }] }] },
      select: { id: true, email: true, firstName: true, phone: true, referralCode: true },
    });
  }

  /** The family's own invitation link (with the sharer's referral code, when known). */
  private async inviteLink(b: { id: string; inviteCode: string | null }, referralCode?: string | null) {
    let code = b.inviteCode;
    if (!code) {
      code = randomBytes(6).toString('base64url');
      await this.prisma.familyThanksgiving.update({ where: { id: b.id }, data: { inviteCode: code } });
      b.inviteCode = code;
    }
    return `${this.site}/thanksgiving/${code}${referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ''}`;
  }

  /**
   * Tells the family (email, portal, app alert and text): booked or moved
   * (confirmation), the week before, and "see you tomorrow" on Saturday.
   * Every message carries their invitation link to share.
   */
  async tellFamily(
    b: { id: string; sunday: string; familyName: string; reason: string; note: string | null; personId: string | null; familyId: string | null; email: string | null; phone: string | null; contactName: string | null; inviteCode: string | null },
    kind: 'booked' | 'moved' | 'week' | 'tomorrow',
    now = new Date(),
  ): Promise<number> {
    if (b.sunday < londonDate(now).date) return 0;
    const family = familyLabel(b.familyName).replace(/^./, (c) => c.toUpperCase());
    const day = sundayLabel(b.sunday);
    const time = clock(church.qa.sunday.time);
    const why = reasonLabel(b.reason, b.reason === 'OTHER' ? null : b.note);
    const write = (name: string, link: string) => {
      const hi = `Hi ${name || 'friend'},`;
      const share = `Invite your family and friends to celebrate with you. This link has the date, time, directions and a countdown:\n${link}`;
      const sign = `God bless you,\n${church.name}`;
      switch (kind) {
        case 'booked':
        case 'moved':
          return {
            subject: `You're booked in: ${family} thanksgiving on ${day} 🎉`,
            body: [hi, '', `${kind === 'moved' ? 'Your Sunday has changed. ' : 'Wonderful news! '}The ${family} will give thanks to God on ${day}${why ? ` (${why})` : ''}. The service starts at ${time} at ${church.address}.`, '', share, '', `Need to change the Sunday? ${this.site}/portal/thanksgiving`, '', sign].join('\n'),
            sms: `${church.app.shortName}: ${family} thanksgiving is booked for ${day}, ${time} 🎉 Invite family & friends: ${link}`,
          };
        case 'week':
          return {
            subject: `This Sunday: ${family} thanksgiving 🎉`,
            body: [hi, '', `Get ready to celebrate! 🎉 This Sunday, ${day}, is the ${family} thanksgiving. The service starts at ${time} at ${church.address}.`, '', `There's still time to invite your family and friends. The more, the merrier!\n${link}`, '', sign].join('\n'),
            sms: `${church.app.shortName}: this Sunday (${day}, ${time}) is the ${family} thanksgiving 🎉 Invite family & friends, the more the merrier: ${link}`,
          };
        case 'tomorrow':
          return {
            subject: `See you tomorrow! 🎉 ${family} thanksgiving`,
            body: [
              hi, '',
              `See you tomorrow! 🎉 Tomorrow is the ${family} thanksgiving, and we can't wait to celebrate with you.`, '',
              `Bring your biggest smile 😊 and put on your dancing shoes 💃🏾🕺🏾: we're going to praise God together!`, '',
              `⏰ ${time}\n📍 ${church.address}`, '',
              `Room for one more? Send your invitation:\n${link}`, '',
              `See you in the morning!\n${church.name}`,
            ].join('\n'),
            sms: `See you tomorrow! 🎉 ${family} thanksgiving, ${time}. Bring your smile 😊 and your dancing shoes 💃🏾🕺🏾 Invite one more: ${link}`,
          };
      }
    };

    const people = await this.familyPeople(b);
    let n = 0;
    for (const p of people) {
      const m = write(p.firstName, await this.inviteLink(b, p.referralCode));
      await this.notifications.deliverNow([p] as never, { type: NotificationType.ANNOUNCEMENT, templateKey: `thanksgiving.family.${kind}`, respectPreferences: false, ...m });
      n++;
    }
    // A family added by staff who isn't on the portal: the contact on the booking.
    if (!people.length && (b.email || b.phone)) {
      const m = write((b.contactName ?? '').split(' ')[0], await this.inviteLink(b));
      if (b.email) await this.notifications.emailAddress(b.email, m.subject, m.body, `thanksgiving.family.${kind}`);
      if (b.phone) await this.notifications.textNumber(b.phone, m.sms, `thanksgiving.family.${kind}`);
      n++;
    }
    return n;
  }
}
