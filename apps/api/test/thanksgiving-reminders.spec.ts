import { ThanksgivingService } from '../src/modules/thanksgiving/thanksgiving.service';

const booking = (o: any = {}) => ({ id: 'b1', parishId: 'p', sunday: '2027-01-10', familyName: 'Odukoya', contactName: null, phone: null, email: null, personId: 'mum', familyId: 'fam', inviteCode: 'abc12345', reason: 'NEW_YEAR', note: null, source: 'PORTAL', createdById: null, cancelledAt: null, createdAt: new Date(), ...o });

function make(rows: any[] = [booking()]) {
  const emails: any[] = [];
  const texts: any[] = [];
  const was: any[] = [];
  const prisma: any = {
    person: {
      findUnique: jest.fn(async () => ({ referralCode: 'MUM1' })),
      findMany: jest.fn(async () => [
        { id: 'mum', firstName: 'Bola', email: 'bola@x.com', phone: '07700 900111', notificationPreferences: null },
        { id: 'dad', firstName: 'Tunde', email: 'tunde@x.com', phone: '+447700900111', notificationPreferences: null },
      ]),
    },
    familyThanksgiving: { findMany: jest.fn(async () => rows), update: jest.fn() },
    waConversation: { findUnique: jest.fn(async () => null) },
  };
  const notifications: any = {
    deliverNow: jest.fn(async (to: any[], m: any) => emails.push({ to: to[0].id, subject: m.subject, body: m.body })),
    sendMessage: jest.fn(async (to: any, subject: string) => emails.push({ to: to.email, subject })),
  };
  const sms: any = { send: jest.fn(async (m: any) => texts.push(m)) };
  const whatsapp: any = { isConfigured: true, sendTemplate: jest.fn(async (to: string, sid: string, v: any) => was.push({ to, v })) };
  const cfg: any = { get: (k: string) => (k === 'twilio' ? { waThanksgivingSid: 'HX' + 'a'.repeat(32) } : 'https://rccgcarlisle.org') };
  return { svc: new ThanksgivingService(prisma, cfg, notifications, sms, whatsapp), emails, texts, was };
}

describe('Family thanksgiving reminders to the family', () => {
  it('confirms to every adult in the household, one text and WhatsApp per phone, with the invitation link', async () => {
    const { svc, emails, texts, was } = make();
    expect(await svc.notifyFamily(booking() as any, 'CONFIRM')).toBe(2);
    expect(emails.map((e) => e.to)).toEqual(['mum', 'dad']);
    expect(emails[0].subject).toBe('Family thanksgiving booked: Sunday 10 January 2027');
    expect(emails[0].body).toContain('https://rccgcarlisle.org/thanksgiving/abc12345?ref=MUM1');
    expect(texts).toHaveLength(1); // mum and dad share a phone
    expect(texts[0].body).toContain('Invite family & friends: https://rccgcarlisle.org/thanksgiving/abc12345');
    expect(was).toEqual([{ to: '+447700900111', v: { '1': 'Bola', '2': expect.stringContaining('booked for Sunday 10 January 2027'), '3': 'https://rccgcarlisle.org/thanksgiving/abc12345?ref=MUM1' } }]);
  });

  it('sends the Monday reminder from 9am and the fun Saturday one from 6pm, once each', async () => {
    const { svc, emails, texts } = make();
    const claimed = new Set<string>();
    const claim = async (k: string) => (claimed.has(k) ? false : (claimed.add(k), true));
    expect(await svc.remindFamilies(claim, new Date('2027-01-04T08:00:00Z'))).toBe(0); // Monday 8am
    expect(await svc.remindFamilies(claim, new Date('2027-01-04T09:05:00Z'))).toBe(2);
    expect(await svc.remindFamilies(claim, new Date('2027-01-04T10:05:00Z'))).toBe(0);
    expect(emails[0].subject).toBe('Your family thanksgiving is this Sunday');
    expect(await svc.remindFamilies(claim, new Date('2027-01-09T18:10:00Z'))).toBe(2); // Saturday 6pm
    const sat = emails[emails.length - 1];
    expect(sat.subject).toBe('See you tomorrow at 10am! 🎉');
    expect(sat.body).toContain("You don't need to bring anything: just bring your smile and put on your dancing shoes!");
    expect(texts).toHaveLength(1); // the Saturday one is email, portal and WhatsApp only
  });

  it('reaches a chat booking with no account through the contact details given', async () => {
    const { svc, texts, emails } = make();
    expect(await svc.notifyFamily(booking({ personId: null, familyId: null, contactName: 'Grace Kayode', phone: '07700900222', email: 'grace@x.com', familyName: 'Kayode' }) as any, 'CONFIRM')).toBe(1);
    expect(texts[0].to).toBe('+447700900222');
    expect(emails[0]).toEqual({ to: 'grace@x.com', subject: 'Family thanksgiving booked: Sunday 10 January 2027' });
  });
});
