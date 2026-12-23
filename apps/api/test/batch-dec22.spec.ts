import 'reflect-metadata';
import { TestimoniesService, upcomingSundays } from '../src/modules/testimonies/testimonies.service';
import { FeedbackService } from '../src/modules/feedback/feedback.service';
import { PrayerService } from '../src/modules/prayer/prayer.service';
import { countSingles, splitAgeGroups } from '../src/modules/reports/reports.service';

const config: any = { get: () => 'https://rccgcarlisle.org' };

describe('testimonies', () => {
  const make = (booked: { liveSunday: Date; _count: { _all: number } }[] = []) => {
    const prisma: any = {
      testimony: {
        groupBy: jest.fn(async () => booked),
        create: jest.fn(async ({ data }: any) => ({ id: 't1', status: 'PENDING', ...data })),
        findMany: jest.fn(async () => []),
      },
      prayerRequest: { findFirst: jest.fn(), findUnique: jest.fn() },
      person: { findUnique: jest.fn(async () => ({ firstName: 'Ada', lastName: 'Obi' })) },
    };
    const videos: any = { enabled: false, verify: jest.fn(async () => 'video/mp4') };
    const notifications: any = { alertPastors: jest.fn(async () => undefined) };
    return { svc: new TestimoniesService(prisma, videos, notifications, config), prisma, notifications };
  };

  it('offers the next six Sundays (UK date), never today', () => {
    // Sunday 27/12/2026 at 10am: the first slot is the following Sunday.
    const s = upcomingSundays(6, new Date('2026-12-27T10:00:00Z'));
    expect(s[0]).toBe('2027-01-03');
    expect(s).toHaveLength(6);
    // Tuesday 22/12/2026: this coming Sunday is the first.
    expect(upcomingSundays(1, new Date('2026-12-22T12:00:00Z'))).toEqual(['2026-12-27']);
  });

  it('refuses a Sunday that already has three people', async () => {
    const first = upcomingSundays(1)[0];
    const { svc } = make([{ liveSunday: new Date(`${first}T00:00:00Z`), _count: { _all: 3 } }]);
    await expect(svc.create({ type: 'LIVE', liveSunday: first, name: 'Ada', phone: '07700900000' } as any)).rejects.toThrow('full');
  });

  it('books a live slot, never anonymous, and alerts the pastors', async () => {
    const first = upcomingSundays(1)[0];
    const { svc, prisma, notifications } = make();
    const r = await svc.create({ type: 'LIVE', liveSunday: first, name: 'Ada', phone: '07700900000', isAnonymous: true } as any);
    expect(r.liveSunday?.toISOString().slice(0, 10)).toBe(first);
    expect(prisma.testimony.create.mock.calls[0][0].data.isAnonymous).toBe(false);
    expect(notifications.alertPastors).toHaveBeenCalled();
  });

  it('asks a visitor for a name and a phone or email', async () => {
    const { svc } = make();
    await expect(svc.create({ type: 'WRITTEN', content: 'God healed my mother last month, praise Him.' } as any)).rejects.toThrow('name');
    await expect(svc.create({ type: 'WRITTEN', name: 'Ada', content: 'God healed my mother last month, praise Him.' } as any)).rejects.toThrow('phone');
    await expect(svc.create({ type: 'WRITTEN', isAnonymous: true, content: 'God healed my mother last month, praise Him.' } as any)).resolves.toMatchObject({ id: 't1' });
  });

  it('needs guardian consent for an under-18 video', async () => {
    const { svc } = make();
    await expect(svc.create({ type: 'VIDEO', isAnonymous: true, isUnder18: true, videoBlobName: '2026-12/x.mp4' } as any)).rejects.toThrow('guardian');
  });

  it('the public list never includes contact details', async () => {
    const { svc, prisma } = make();
    await svc.findFeaturedPublic();
    const select = prisma.testimony.findMany.mock.calls[0][0].select;
    expect(select.submitterEmail).toBeUndefined();
    expect(select.submitterPhone).toBeUndefined();
    expect(select.person?.select?.email).toBeUndefined();
  });
});

describe('feedback', () => {
  it('alerts the pastors without the sender name when anonymous', async () => {
    const prisma: any = { feedback: { create: jest.fn(async ({ data }: any) => ({ id: 'f1', status: 'NEW', ...data })) } };
    const notifications: any = { alertPastors: jest.fn(async () => undefined) };
    const svc = new FeedbackService(prisma, notifications, config);
    const r = await svc.create({ type: 'SERMON', content: 'The sermon was a blessing', isAnonymous: true, guestName: 'Ada' } as any);
    expect(r).toEqual({ id: 'f1', status: 'NEW' });
    const [subject, body] = notifications.alertPastors.mock.calls[0];
    expect(subject).toContain('Sunday service');
    expect(body).not.toContain('Ada');
  });
});

describe('prayer', () => {
  const make = (status = 'RECEIVED') => {
    const prisma: any = {
      prayerRequest: {
        create: jest.fn(async ({ data }: any) => ({ id: 'p1', ...data })),
        findUnique: jest.fn(async () => ({ id: 'p1', status, personId: 'm1', guestEmail: null, guestName: null, answeredAt: null, closedAt: null, testimonyPromptCount: 0 })),
        update: jest.fn(async ({ data }: any) => ({ id: 'p1', ...data })),
      },
      person: { findUnique: jest.fn(async () => ({ id: 'm1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Obi', phone: null })) },
    };
    const notifications: any = {
      alertPastors: jest.fn(async () => undefined),
      sendPrayerAcknowledgement: jest.fn(),
      sendUrgentPrayerAlert: jest.fn(),
      sendMessage: jest.fn(async () => undefined),
      notifyPortal: jest.fn(async () => undefined),
      portalUrl: 'https://rccgcarlisle.org/portal',
    };
    return { svc: new PrayerService(prisma, notifications, { promptTestimony: jest.fn() } as any), notifications };
  };

  it('tells the pastors about every prayer request, hiding the name when anonymous', async () => {
    const { svc, notifications } = make();
    await svc.create({ category: 'Healing', request: 'Please pray for my knee', shareAnonymously: true } as any, 'm1');
    const [, body, link, type] = notifications.alertPastors.mock.calls[0];
    expect(body).not.toContain('Ada');
    expect(link).toBe('https://rccgcarlisle.org/admin/prayer');
    expect(type).toBe('PRAYER');
  });

  it('messages the person once when the pastor starts praying', async () => {
    const { svc, notifications } = make('RECEIVED');
    await svc.updateStatus('p1', 'PRAYING' as any);
    expect(notifications.sendMessage).toHaveBeenCalledTimes(1);
    expect(notifications.notifyPortal).toHaveBeenCalledWith(['m1'], 'PRAYER', 'Your pastor is praying for you', expect.any(String));
    const again = make('PRAYING');
    await again.svc.updateStatus('p1', 'PRAYING' as any);
    expect(again.notifications.sendMessage).not.toHaveBeenCalled();
  });
});

describe('dashboard age groups', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  it('counts children <13, teens 13-17, youths 18-25, men and women 26+, household children included', () => {
    const g = splitAgeGroups(
      [
        { gender: 'MALE', dateOfBirth: d('1980-05-01') }, // man
        { gender: 'FEMALE', dateOfBirth: null }, // no age: woman
        { gender: 'FEMALE', dateOfBirth: d('2010-01-01') }, // 16: teen
        { gender: 'MALE', dateOfBirth: d('2001-12-22') }, // 25 today: youth
        { gender: 'FEMALE', dateOfBirth: d('2000-12-21') }, // 26: woman
        { gender: 'MALE', dateOfBirth: d('2008-12-22') }, // 18 today: youth
        { gender: 'NOT_SPECIFIED', dateOfBirth: d('1990-01-01') },
      ],
      [
        { gender: 'MALE', dateOfBirth: d('2013-12-22') }, // 13 today: teen
        { gender: 'FEMALE', dateOfBirth: d('2013-12-23') }, // 12: child
        { dateOfBirth: null }, // no age, no gender
      ],
      now,
    );
    expect(g).toEqual({ men: 1, women: 2, youths: 2, teens: 2, children: 1, notSpecified: 2 });
  });
});

describe('dashboard singles', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  it('counts adults recorded as single, by gender; children and married people are left out', () => {
    const s = countSingles(
      [
        { gender: 'MALE', dateOfBirth: d('1995-01-01'), maritalStatus: 'SINGLE' }, // single man
        { gender: 'FEMALE', dateOfBirth: d('2003-06-01'), maritalStatus: 'SINGLE' }, // single woman, 23
        { gender: 'FEMALE', dateOfBirth: null, maritalStatus: 'SINGLE' }, // no age: adult
        { gender: 'MALE', dateOfBirth: d('2010-01-01'), maritalStatus: 'SINGLE' }, // 16: not counted
        { gender: 'MALE', dateOfBirth: d('1980-01-01'), maritalStatus: 'MARRIED' },
        { gender: 'NOT_SPECIFIED', dateOfBirth: d('1990-01-01'), maritalStatus: 'SINGLE' }, // in total only
      ],
      [
        { gender: 'MALE', dateOfBirth: d('2015-01-01'), maritalStatus: 'SINGLE' }, // child: not counted
        { gender: 'MALE', dateOfBirth: d('2006-01-01'), maritalStatus: 'SINGLE' }, // 20, household: counted
        { gender: 'FEMALE', dateOfBirth: null, maritalStatus: 'SINGLE' }, // household child, no age: not counted
      ],
      now,
    );
    expect(s).toEqual({ total: 5, male: 2, female: 2 });
  });
});
