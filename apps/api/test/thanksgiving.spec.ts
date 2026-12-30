import { londonToUtc } from '../src/common/time/london';
import { church } from '@churchos/church-config';
import { familyLabel, sameFamily, SEASON, ThanksgivingService } from '../src/modules/thanksgiving/thanksgiving.service';

const at = (iso: string) => new Date(iso);

function make(opts: { noSeniorAccount?: boolean; seniorCopies?: string[]; familyPeople?: any[] } = {}) {
  const rows: any[] = [];
  const sent: any[] = [];
  const portal: any[] = [];
  const prisma: any = {
    family: {
      findUnique: jest.fn(async ({ where }: any) => (where.id === 'fam-ade' ? { householdName: 'Adewale household' } : null)),
      findMany: jest.fn(async () => [{ id: 'fam-ade', householdName: 'Adewale household', _count: { members: 3, children: 2 } }]),
    },
    person: {
      findUnique: jest.fn(async () => ({ referralCode: 'SAM123', family: { id: 'fam-ade', householdName: 'Adewale household' } })),
      // Pastors' portal accounts (church-config thanksgiving.pastorEmails), when there are any.
      // The family's adults (asked with isMinor: false), or else the pastors' portal accounts.
      findMany: jest.fn(async ({ where }: any) =>
        where.isMinor === false ? (opts.familyPeople ?? []) : opts.noSeniorAccount ? [] : [{ id: 'senior', email: church.thanksgiving.pastorEmails[0], firstName: 'Pastor', copyEmailsTo: opts.seniorCopies ?? [] }],
      ),
    },
    parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
    familyThanksgiving: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => !r.cancelledAt && (where.sunday?.in ? where.sunday.in.includes(r.sunday) : typeof where.sunday === 'string' ? r.sunday === where.sunday : true))),
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => !r.cancelledAt && (typeof where.sunday === 'string' ? r.sunday === where.sunday : !where.sunday?.gte || r.sunday >= where.sunday.gte) && (!where.id || r.id === where.id) && (!where.OR || where.OR.some((o: any) => (o.familyName && r.familyName.toLowerCase() === o.familyName.equals.toLowerCase()) || (o.familyId && o.familyId === r.familyId) || (o.personId && o.personId === r.personId)))) ?? null),
      updateMany: jest.fn(async ({ where, data }: any) => { if (where.familyId) { rows.filter((r) => !r.cancelledAt && r.familyId === where.familyId).forEach((r) => (r.cancelledAt = data.cancelledAt)); return; } rows.filter((r) => !r.cancelledAt && r.familyName.toLowerCase() === where.familyName.equals.toLowerCase() && where.OR.some((o: any) => (o.phone && o.phone === r.phone) || (o.personId && o.personId === r.personId))).forEach((r) => (r.cancelledAt = data.cancelledAt)); }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data)),
      findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.inviteCode === where.inviteCode) ?? null),
      create: jest.fn(async ({ data }: any) => { const r = { id: String(rows.length + 1), cancelledAt: null, createdAt: new Date(), ...data }; rows.push(r); return r; }),
    },
  };
  const notifications: any = {
    superAdmins: jest.fn(async () => [{ id: 'sam', email: 'pastor@x', firstName: 'Sam' }, { id: 'samuel', email: 'samuel@x', firstName: 'Samuel' }]),
    notifyPortal: jest.fn(async (ids: string[], _t: any, title: string) => portal.push({ ids, title })),
    deliverNow: jest.fn(async (to: any[], m: any) => sent.push({ to: to.map((x) => x.id), subject: m.subject, body: m.body })),
    emailAddress: jest.fn(),
    textNumber: jest.fn(async () => true),
  };
  const svc = new ThanksgivingService(prisma, { get: () => church.siteUrl } as any, notifications);
  return { svc, rows, sent, portal, notifications };
}

describe('Family thanksgiving', () => {
  it('names families nicely', () => {
    expect([familyLabel('Odukoya'), familyLabel('The Kayode family'), familyLabel('  Ade  '), familyLabel('KAYODE'), familyLabel("O'NEIL-SMITH")]).toEqual(['Odukoya family', 'Kayode family', 'Ade family', 'Kayode family', "O'Neil-Smith family"]);
  });

  it('lists the Sundays from January to March', async () => {
    const { svc } = make();
    const list = await svc.sundays(at('2026-12-30T12:00:00Z'));
    expect(list[0]).toMatchObject({ sunday: '2027-01-03', label: 'Sunday 3 January 2027', booked: 0 });
    expect(list[list.length - 1].sunday).toBe(SEASON.to);
    expect(list).toHaveLength(13);
  });

  it('books through the chatbot, tells the pastors, and moves a family who books again', async () => {
    const { svc, rows, portal } = make();
    const now = at('2026-12-30T12:00:00Z');
    await expect(svc.book({ sunday: '2027-01-05', familyName: 'Odukoya', reason: 'BIRTHDAY' }, 'WEBCHAT', null, now)).rejects.toThrow(/Sunday/);
    await expect(svc.book({ sunday: '2027-04-04', familyName: 'Odukoya', reason: 'BIRTHDAY' }, 'WEBCHAT', null, now)).rejects.toThrow(/January to March/);
    await expect(svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', reason: 'OTHER' }, 'WEBCHAT', null, now)).rejects.toThrow(/thanking God for/);
    await svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', phone: '07700 900111', reason: 'OTHER', note: 'New baby' }, 'WEBCHAT', null, now);
    expect(portal[0]).toEqual({ ids: ['senior', 'sam', 'samuel'], title: 'Family thanksgiving: Odukoya family, Sunday 10 January 2027' });
    await svc.book({ sunday: '2027-01-17', familyName: 'odukoya', phone: '+447700900111', reason: 'NEW_YEAR' }, 'WEBCHAT', null, now);
    expect(rows.filter((r) => !r.cancelledAt).map((r) => r.sunday)).toEqual(['2027-01-17']);
    const again = await svc.book({ sunday: '2027-01-17', familyName: 'Odukoya', reason: 'NEW_YEAR' }, 'STAFF', 'admin', now);
    expect(again.already).toBe(true);
  });

  it('sends Sunday\'s list to the senior pastor and the Super Admins before 8am, once', async () => {
    const { svc, sent } = make();
    const now = at('2026-12-30T12:00:00Z');
    await svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', contactName: 'Tunde Odukoya', reason: 'NEW_YEAR' }, 'STAFF', 'a', now);
    await svc.book({ sunday: '2027-01-10', familyName: 'Kayode', reason: 'WEDDING_ANNIVERSARY', note: '25 years' }, 'STAFF', 'a', now);
    await svc.book({ sunday: '2027-01-17', familyName: 'Ade', reason: 'other', note: 'Graduation' }, 'STAFF', 'a', now);
    const claimed = new Set<string>();
    const claim = async (k: string) => (claimed.has(k) ? false : (claimed.add(k), true));
    expect(await svc.weekly(claim, at('2027-01-09T07:00:00Z'))).toBe(false); // Saturday
    expect(await svc.weekly(claim, at('2027-01-10T07:05:00Z'))).toBe(true);
    expect(await svc.weekly(claim, at('2027-01-10T07:15:00Z'))).toBe(false);
    expect(sent[0].to).toEqual(['senior', 'sam', 'samuel']);
    expect(sent[0].subject).toBe('Family thanksgiving today: Odukoya family, Kayode family');
    expect(sent[0].body).toContain('- Odukoya family (Tunde Odukoya): New Year thanksgiving');
    expect(sent[0].body).toContain('- Kayode family: Wedding anniversary thanksgiving (25 years)');
    expect(sent[0].body).toContain('Next Sunday, Sunday 17 January 2027:\n- Ade family: Graduation');
  });

  it('picks a registered family from the list, and one family keeps one Sunday', async () => {
    const { svc, rows } = make();
    const now = at('2026-12-30T12:00:00Z');
    expect(await svc.families('a')).toEqual([]);
    expect(await svc.families('adew')).toEqual([{ id: 'fam-ade', name: 'Adewale family', surname: 'Adewale', people: 5 }]);
    await expect(svc.book({ sunday: '2027-01-10', familyName: '', familyId: 'nope', reason: 'BIRTHDAY' }, 'PORTAL', null, now)).rejects.toThrow(/not on the list/);
    const a = await svc.book({ sunday: '2027-01-10', familyName: '', familyId: 'fam-ade', personId: 'mum', reason: 'BIRTHDAY' }, 'PORTAL', null, now);
    expect(a.booking).toMatchObject({ familyName: 'Adewale', familyId: 'fam-ade' });
    // Dad books another Sunday for the same household: it moves.
    await svc.book({ sunday: '2027-02-14', familyName: '', familyId: 'fam-ade', personId: 'dad', reason: 'WEDDING_ANNIVERSARY' }, 'PORTAL', null, now);
    expect(rows.filter((r) => !r.cancelledAt).map((r) => r.sunday)).toEqual(['2027-02-14']);
    // In the website chat, a known member's booking links to their household.
    const w = await svc.book({ sunday: '2027-02-14', familyName: 'Adewale', personId: 'dad', reason: 'NEW_YEAR' }, 'WEBCHAT', null, now);
    expect(w.already).toBe(true);
    // Booking for a friend's family in the chat doesn't touch the sender's household.
    const f = await svc.book({ sunday: '2027-03-07', familyName: 'Kayode', personId: 'dad', reason: 'BIRTHDAY' }, 'WEBCHAT', null, now);
    expect(f.booking.familyId).toBeNull();
    expect(rows.filter((r) => !r.cancelledAt).map((r) => r.sunday)).toEqual(['2027-02-14', '2027-03-07']);
    expect([sameFamily('Odukoya', 'The Odukoyas'), sameFamily('Adewale household', 'adewale family'), sameFamily('Ade', 'Adewale')]).toEqual([true, true, false]);
  });

  it('emails every pastor address once, also those without a portal account', async () => {
    const { svc, notifications } = make();
    await svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', reason: 'NEW_YEAR' }, 'STAFF', 'a', at('2026-12-30T12:00:00Z'));
    await svc.weekly(async () => true, at('2027-01-10T07:05:00Z'));
    // The first address is a portal account (emailed through deliverNow); the rest are emailed directly.
    const direct = notifications.emailAddress.mock.calls.map((c: unknown[]) => c[0]);
    expect(direct).toEqual(church.thanksgiving.pastorEmails.slice(1).map((e) => e.toLowerCase()));
    if (direct.length) expect(notifications.emailAddress).toHaveBeenCalledWith(expect.any(String), 'Family thanksgiving today: Odukoya family', expect.stringContaining('Odukoya family'), 'thanksgiving.weekly');
  });

  it('emails all pastor addresses directly when none has a portal account', async () => {
    const { svc, notifications } = make({ noSeniorAccount: true });
    await svc.weekly(async () => true, at('2027-01-10T07:05:00Z'));
    expect(notifications.emailAddress.mock.calls.map((c: unknown[]) => c[0])).toEqual(church.thanksgiving.pastorEmails.map((e) => e.toLowerCase()));
  });

  it('makes a WhatsApp invitation link for the family, carrying the sharer\'s referral code', async () => {
    const { svc } = make();
    const now = at('2026-12-30T12:00:00Z');
    await expect(svc.invite('dad', false, undefined, now)).rejects.toThrow(/Book your family/);
    await svc.book({ sunday: '2027-02-14', familyName: '', familyId: 'fam-ade', personId: 'mum', reason: 'WEDDING_ANNIVERSARY', note: 'private' }, 'PORTAL', null, now);
    const inv = await svc.invite('dad', false, undefined, now);
    expect(inv.url).toMatch(new RegExp(`^https://${church.domain.replace(/\./g, '\\.')}/thanksgiving/[\\w-]{8}\\?ref=SAM123$`));
    expect(inv.message).toContain(`Our family will be giving thanks to God for our wedding anniversary on Sunday 14 February 2027 at ${church.name}`);
    expect((await svc.invite('dad', false, undefined, now)).url).toBe(inv.url); // same link each time
    const code = inv.url.split('/').pop()!.split('?')[0];
    const pub = await svc.publicInvite(code);
    expect(pub).toEqual({ family: 'Adewale family', sunday: '2027-02-14', label: 'Sunday 14 February 2027', reason: 'Wedding anniversary thanksgiving', startsAt: londonToUtc('2027-02-14', church.qa.sunday.time).toISOString() });
    expect(JSON.stringify(pub)).not.toContain('private');
    expect(await svc.publicInvite('nope')).toBeNull();
  });

  it("doesn't email a pastor's inbox twice when it already gets copies of the account's emails", async () => {
    const { svc, notifications } = make({ seniorCopies: church.thanksgiving.pastorEmails.slice(1) });
    await svc.weekly(async () => true, at('2027-01-10T07:05:00Z'));
    expect(notifications.emailAddress).not.toHaveBeenCalled();
  });

  describe('messages to the family', () => {
    const adults = [
      { id: 'dad', email: 'dad@x.org', firstName: 'Tunde', phone: '+447700900111', referralCode: 'DAD1' },
      { id: 'mum', email: 'mum@x.org', firstName: 'Bisi', phone: null, referralCode: 'MUM1' },
    ];

    it('confirms a booking to each adult, with their own invitation link to share', async () => {
      const { svc, sent } = make({ familyPeople: adults });
      await svc.book({ sunday: '2027-01-10', familyName: '', familyId: 'fam-ade', personId: 'dad', reason: 'NEW_YEAR' }, 'PORTAL', null, at('2026-12-30T12:00:00Z'));
      const mine = sent.filter((m) => m.subject.startsWith("You're booked in"));
      expect(mine.map((m) => m.to[0])).toEqual(['dad', 'mum']);
      expect(mine[0].subject).toBe("You're booked in: Adewale family thanksgiving on Sunday 10 January 2027 🎉");
      expect(mine[0].body).toContain('Hi Tunde,');
      expect(mine[0].body).toMatch(/\/thanksgiving\/[\w-]{8}\?ref=DAD1/);
      expect(mine[1].body).toMatch(/\?ref=MUM1/);
      expect(mine[0].body).toContain(church.address);
    });

    it('reminds them the Monday before, and says "see you tomorrow" on Saturday evening, once each', async () => {
      const { svc, sent } = make({ familyPeople: adults });
      await svc.book({ sunday: '2027-01-10', familyName: '', familyId: 'fam-ade', personId: 'dad', reason: 'BIRTHDAY' }, 'PORTAL', null, at('2026-12-30T12:00:00Z'));
      sent.length = 0;
      const claimed = new Set<string>();
      const claim = async (k: string) => (claimed.has(k) ? false : (claimed.add(k), true));
      expect(await svc.familyReminders(claim, at('2027-01-04T09:30:00Z'))).toBe(0); // Monday, before 10am
      expect(await svc.familyReminders(claim, at('2027-01-04T10:05:00Z'))).toBe(2);
      expect(await svc.familyReminders(claim, at('2027-01-04T10:15:00Z'))).toBe(0); // already sent
      expect(sent[0].subject).toBe('This Sunday: Adewale family thanksgiving 🎉');
      expect(await svc.familyReminders(claim, at('2027-01-09T17:50:00Z'))).toBe(0); // Saturday, before 6pm
      expect(await svc.familyReminders(claim, at('2027-01-09T18:05:00Z'))).toBe(2);
      const tomorrow = sent.find((m) => m.subject.startsWith('See you tomorrow'));
      expect(tomorrow.body).toContain('Bring your biggest smile 😊 and put on your dancing shoes 💃🏾🕺🏾');
      expect(tomorrow.body).toMatch(/\/thanksgiving\/[\w-]{8}\?ref=DAD1/);
    });

    it('reaches a family added by staff through the contact on the booking (email and text)', async () => {
      const { svc, notifications } = make();
      await svc.book({ sunday: '2027-01-10', familyName: 'Bello', contactName: 'Ada Bello', email: 'ada@x.org', phone: '07700 900333', reason: 'NEW_YEAR' }, 'STAFF', 'a', at('2026-12-30T12:00:00Z'));
      expect(notifications.emailAddress).toHaveBeenCalledWith('ada@x.org', "You're booked in: Bello family thanksgiving on Sunday 10 January 2027 🎉", expect.stringContaining('Hi Ada,'), 'thanksgiving.family.booked');
      expect(notifications.textNumber).toHaveBeenCalledWith('+447700900333', expect.stringContaining('Bello family thanksgiving is booked for Sunday 10 January 2027'), 'thanksgiving.family.booked');
    });
  });
});
