import 'reflect-metadata';
import { DailyJobsService, isSameDay, londonParts } from '../src/modules/daily/daily-jobs.service';

describe('daily greetings', () => {
  it('uses the UK date and hour, including summer time', () => {
    expect(londonParts(new Date('2026-07-01T06:30:00Z'))).toMatchObject({ date: '2026-07-01', hour: 7 });
    expect(londonParts(new Date('2026-12-31T23:30:00Z'))).toMatchObject({ date: '2026-12-31', hour: 23 });
  });

  it('matches birthdays by day and month, and 29 Feb on 28 Feb in other years', () => {
    expect(isSameDay(new Date('1990-12-03T00:00:00Z'), { date: '2026-12-03', month: 12, day: 3 })).toBe(true);
    expect(isSameDay(new Date('1990-12-04T00:00:00Z'), { date: '2026-12-03', month: 12, day: 3 })).toBe(false);
    expect(isSameDay(new Date('2000-02-29T00:00:00Z'), { date: '2027-02-28', month: 2, day: 28 })).toBe(true);
    expect(isSameDay(new Date('2000-02-29T00:00:00Z'), { date: '2028-02-28', month: 2, day: 28 })).toBe(false);
  });

  it('greets by email, portal and text; shares with the church family unless switched off', async () => {
    const people = [
      { id: 'a', email: 'a@x.com', phone: '07700900001', firstName: 'Ada', lastName: 'Obi', dateOfBirth: new Date('1990-12-03'), weddingAnniversary: null, notificationPreferences: null },
      { id: 'b', email: 'b@x.com', phone: '07700900002', firstName: 'Ben', lastName: 'Eze', dateOfBirth: null, weddingAnniversary: new Date('2015-12-03'), notificationPreferences: { BIRTHDAY_ANNIVERSARY: [] } },
      { id: 'c', email: 'c@x.com', phone: null, firstName: 'Cy', lastName: 'Udo', dateOfBirth: new Date('1990-01-01'), weddingAnniversary: null, notificationPreferences: null },
      { id: 'd', email: 'd@x.com', phone: null, firstName: 'Dee', lastName: 'Ola', dateOfBirth: new Date('1985-12-03'), weddingAnniversary: null, notificationPreferences: { SHARE_CELEBRATIONS: [] } },
    ];
    const family = [{ id: 'z', email: 'z@x.com', firstName: 'Zed', notificationPreferences: null }];
    const prisma = { person: { findMany: jest.fn().mockResolvedValueOnce(people).mockResolvedValueOnce(family) }, notification: { create: jest.fn() } };
    const notifications = {
      smsEnabled: true,
      sendBirthdayGreeting: jest.fn(async () => true),
      sendAnniversaryGreeting: jest.fn(async () => true),
      greetingText: jest.fn(async () => ({ title: 't', body: 'b' })),
      greetingMessage: jest.fn(async () => 'Happy birthday, Ada!'),
      sendText: jest.fn(async () => true),
      communityCelebrationMessage: jest.fn(async (_d: string, list: string) => `Celebrating\n${list}`),
      sendChurchFamilyCelebration: jest.fn(async () => 1),
      sendPastorsDigest: jest.fn(),
    };
    const whatsapp = { isConfigured: false, sendTemplate: jest.fn() };
    const reminders = { sendToAdmins: jest.fn(async () => 2) };
    const svc = new DailyJobsService(prisma as any, {} as any, notifications as any, { get: () => undefined } as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, whatsapp as any, reminders as any);
    const result = await svc.sendGreetings({ date: '2026-12-03', month: 12, day: 3 });

    expect(result).toMatchObject({ celebrations: 3, emails: 2, portal: 2, texts: 1, whatsapps: 0, churchFamily: 1 });
    expect(notifications.sendText).toHaveBeenCalledWith('+447700900001', 'Happy birthday, Ada!', 'Ada', 'greeting.birthday.sms', 'a');
    expect(notifications.sendAnniversaryGreeting).not.toHaveBeenCalled();
    // Church family: Ada and Ben (greetings off for Ben doesn't hide him), not Dee.
    const [fam, date, list] = notifications.sendChurchFamilyCelebration.mock.calls[0] as any;
    expect(fam).toBe(family);
    expect(date).toBe('03/12/2026');
    expect(list).toContain('🎂 Ada Obi: birthday');
    expect(list).toContain('💍 Ben Eze: wedding anniversary');
    expect(list).not.toContain('Dee');
    const familyQuery = prisma.person.findMany.mock.calls[1][0] as any;
    expect(familyQuery.where.NOT[1].id.in.sort()).toEqual(['a', 'b']);
    const [to, , digest, community] = notifications.sendPastorsDigest.mock.calls[0] as any;
    expect(to).toEqual(['samuel.afeni@rccgcarlisle.org', 'christabel.afeni@rccgcarlisle.org']);
    expect(digest).toContain('Ben Eze: wedding anniversary (greetings turned off)');
    expect(digest).toContain('Dee Ola: birthday (not shared with the church)');
    expect(community).toContain('https://wa.me/?text=');
    // The community admins get the same post on WhatsApp, ready to forward.
    expect(reminders.sendToAdmins).toHaveBeenCalledWith('celebrations', expect.stringContaining('Ada Obi'));
  });

  it('sends the WhatsApp greeting only with an approved template', async () => {
    const people = [{ id: 'a', email: null, phone: '07700900001', firstName: 'Ada', lastName: 'Obi', dateOfBirth: new Date('1990-12-03'), weddingAnniversary: null, notificationPreferences: null }];
    const prisma = { person: { findMany: jest.fn().mockResolvedValueOnce(people).mockResolvedValueOnce([]) }, notification: { create: jest.fn() } };
    const notifications: any = {
      smsEnabled: false, greetingText: jest.fn(async () => ({ title: 't', body: 'b' })), communityCelebrationMessage: jest.fn(async () => 'm'),
      sendChurchFamilyCelebration: jest.fn(async () => 0), sendPastorsDigest: jest.fn(),
    };
    const whatsapp = { isConfigured: true, sendTemplate: jest.fn(async () => true) };
    const config = { get: (k: string) => (k === 'twilio' ? { waBirthdaySid: 'HX' + 'a'.repeat(32) } : undefined) };
    const svc = new DailyJobsService(prisma as any, {} as any, notifications, config as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, whatsapp as any, { sendToAdmins: jest.fn(async () => 0) } as any);
    const result = await svc.sendGreetings({ date: '2026-12-03', month: 12, day: 3 });
    expect(whatsapp.sendTemplate).toHaveBeenCalledWith('+447700900001', 'HX' + 'a'.repeat(32), { '1': 'Ada' });
    expect(result.whatsapps).toBe(1);
  });

  it('names couples together for the church family', () => {
    const { celebrationList } = require('../src/modules/daily/daily-jobs.service');
    const l = celebrationList([
      { firstName: 'John', lastName: 'Davies', kind: 'anniversary' },
      { firstName: 'Mary', lastName: 'Davies', kind: 'anniversary' },
      { firstName: 'Ada', lastName: 'Obi', kind: 'birthday' },
    ]);
    expect(l.email).toBe('🎂 Ada Obi: birthday\n💍 John & Mary Davies: wedding anniversary');
    expect(l.whatsapp).toContain('💍 *John & Mary Davies*: wedding anniversary');
  });
});

describe('broadcast messages', () => {
  it('refuses SMS and respects Announcements settings for everyone-messages', async () => {
    const { CommunicationsService } = await import('../src/modules/communications/communications.service');
    const people = [
      { id: 'a', email: 'a@x.com', firstName: 'A', notificationPreferences: null },
      { id: 'b', email: 'b@x.com', firstName: 'B', notificationPreferences: { ANNOUNCEMENT: ['PORTAL'] } },
      { id: 'c', email: 'anonymized-c@deleted.invalid', firstName: 'C', notificationPreferences: null },
    ];
    const created: any[] = [];
    const prisma = {
      communicationBroadcast: { create: jest.fn(async ({ data }) => { created.push(data); return { id: 'x', ...data }; }) },
      communicationBroadcastRecipient: { findMany: jest.fn(async () => []) },
    };
    const notifications = { notifyPortal: jest.fn() };
    const svc = new CommunicationsService(prisma as any, { findLeanForBroadcast: jest.fn(async () => people) } as any, {} as any, notifications as any, { isConfigured: false } as any);

    await expect(svc.createBroadcast({ scope: 'EVERYONE', channel: 'SMS', body: 'hi' } as any)).rejects.toThrow();
    await svc.createBroadcast({ scope: 'EVERYONE', channel: 'ALL', subject: 'S', body: 'hi' } as any);

    const email = created.find((c) => c.channel === 'EMAIL');
    const portal = created.find((c) => c.channel === 'PORTAL');
    expect(email.recipients.create.map((r: any) => r.personId)).toEqual(['a']);
    expect(portal.recipients.create.map((r: any) => r.personId)).toEqual(['a', 'b']);
    expect(notifications.notifyPortal).toHaveBeenCalledWith(['a', 'b'], 'ANNOUNCEMENT', 'S', 'hi');
  });
});
