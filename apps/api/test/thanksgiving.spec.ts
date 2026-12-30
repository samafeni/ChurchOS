import { familyLabel, SEASON, ThanksgivingService } from '../src/modules/thanksgiving/thanksgiving.service';

const at = (iso: string) => new Date(iso);

function make() {
  const rows: any[] = [];
  const sent: any[] = [];
  const portal: any[] = [];
  const prisma: any = {
    parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
    familyThanksgiving: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => !r.cancelledAt && (where.sunday?.in ? where.sunday.in.includes(r.sunday) : true))),
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => !r.cancelledAt && r.sunday === where.sunday && r.familyName.toLowerCase() === where.familyName.equals.toLowerCase()) ?? null),
      updateMany: jest.fn(async ({ where, data }: any) => { rows.filter((r) => !r.cancelledAt && r.familyName.toLowerCase() === where.familyName.equals.toLowerCase() && where.OR.some((o: any) => (o.phone && o.phone === r.phone) || (o.personId && o.personId === r.personId))).forEach((r) => (r.cancelledAt = data.cancelledAt)); }),
      create: jest.fn(async ({ data }: any) => { const r = { id: String(rows.length + 1), cancelledAt: null, createdAt: new Date(), ...data }; rows.push(r); return r; }),
    },
  };
  const notifications: any = {
    superAdmins: jest.fn(async () => [{ id: 'sam', email: 'pastor@x', firstName: 'Sam' }, { id: 'samuel', email: 'samuel@x', firstName: 'Samuel' }]),
    notifyPortal: jest.fn(async (ids: string[], _t: any, title: string) => portal.push({ ids, title })),
    deliverNow: jest.fn(async (to: any[], m: any) => sent.push({ to: to.map((x) => x.id), subject: m.subject, body: m.body })),
  };
  const svc = new ThanksgivingService(prisma, { get: () => 'https://rccgcarlisle.org' } as any, notifications);
  return { svc, rows, sent, portal };
}

describe('Family thanksgiving', () => {
  it('names families nicely', () => {
    expect([familyLabel('Odukoya'), familyLabel('The Kayode family'), familyLabel('  Ade  ')]).toEqual(['Odukoya family', 'Kayode family', 'Ade family']);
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
    await expect(svc.book({ sunday: '2027-01-05', familyName: 'Odukoya', reason: 'BIRTHDAY' }, 'WHATSAPP', null, now)).rejects.toThrow(/Sunday/);
    await expect(svc.book({ sunday: '2027-04-04', familyName: 'Odukoya', reason: 'BIRTHDAY' }, 'WHATSAPP', null, now)).rejects.toThrow(/January to March/);
    await expect(svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', reason: 'OTHER' }, 'WHATSAPP', null, now)).rejects.toThrow(/thanking God for/);
    await svc.book({ sunday: '2027-01-10', familyName: 'Odukoya', phone: '07700 900111', reason: 'OTHER', note: 'New baby' }, 'WHATSAPP', null, now);
    expect(portal[0]).toEqual({ ids: ['sam', 'samuel'], title: 'Family thanksgiving: Odukoya family, Sunday 10 January 2027' });
    await svc.book({ sunday: '2027-01-17', familyName: 'odukoya', phone: '+447700900111', reason: 'NEW_YEAR' }, 'WHATSAPP', null, now);
    expect(rows.filter((r) => !r.cancelledAt).map((r) => r.sunday)).toEqual(['2027-01-17']);
    const again = await svc.book({ sunday: '2027-01-17', familyName: 'Odukoya', reason: 'NEW_YEAR' }, 'STAFF', 'admin', now);
    expect(again.already).toBe(true);
  });

  it('sends Sunday\'s list to Pastor Sam and the Super Admins before 8am, once', async () => {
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
    expect(sent[0].to).toEqual(['sam', 'samuel']);
    expect(sent[0].subject).toBe('Family thanksgiving today: Odukoya family, Kayode family');
    expect(sent[0].body).toContain('- Odukoya family (Tunde Odukoya): New Year thanksgiving');
    expect(sent[0].body).toContain('- Kayode family: Wedding anniversary thanksgiving (25 years)');
    expect(sent[0].body).toContain('Next Sunday, Sunday 17 January 2027:\n- Ade family: Graduation');
  });
});
