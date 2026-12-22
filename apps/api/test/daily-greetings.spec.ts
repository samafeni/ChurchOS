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

  it('greets by email and portal by default, respects opt-out, and sends the pastors a list', async () => {
    const people = [
      { id: 'a', email: 'a@x.com', firstName: 'Ada', lastName: 'Obi', dateOfBirth: new Date('1990-12-03'), weddingAnniversary: null, notificationPreferences: null },
      { id: 'b', email: 'b@x.com', firstName: 'Ben', lastName: 'Eze', dateOfBirth: null, weddingAnniversary: new Date('2015-12-03'), notificationPreferences: { BIRTHDAY_ANNIVERSARY: [] } },
      { id: 'c', email: 'c@x.com', firstName: 'Cy', lastName: 'Udo', dateOfBirth: new Date('1990-01-01'), weddingAnniversary: null, notificationPreferences: null },
    ];
    const prisma = { person: { findMany: jest.fn(async () => people) }, notification: { create: jest.fn() } };
    const notifications = {
      sendBirthdayGreeting: jest.fn(async () => true),
      sendAnniversaryGreeting: jest.fn(async () => true),
      greetingText: jest.fn(async () => ({ title: 't', body: 'b' })),
      sendPastorsDigest: jest.fn(),
    };
    const svc = new DailyJobsService(prisma as any, {} as any, notifications as any, { get: () => undefined } as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result = await svc.sendGreetings({ date: '2026-12-03', month: 12, day: 3 });

    expect(result).toEqual({ celebrations: 2, emails: 1, portal: 1 });
    expect(notifications.sendBirthdayGreeting).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    expect(notifications.sendAnniversaryGreeting).not.toHaveBeenCalled();
    const [to, date, list] = notifications.sendPastorsDigest.mock.calls[0];
    expect(to).toEqual(['samuel.afeni@rccgcarlisle.org', 'christabel.afeni@rccgcarlisle.org']);
    expect(date).toBe('03/12/2026');
    expect(list).toContain('Ada Obi: birthday');
    expect(list).toContain('Ben Eze: wedding anniversary (greetings turned off)');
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
