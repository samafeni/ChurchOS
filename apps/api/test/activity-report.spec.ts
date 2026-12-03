import 'reflect-metadata';
import { ReportsService } from '../src/modules/reports/reports.service';

describe('activity report', () => {
  it('groups people by how long they have been quiet', async () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
    const people = ['a', 'b', 'c', 'd'].map((id) => ({ id, firstName: id, lastName: 'X', email: `${id}@x.com`, phone: null, status: 'MEMBER', createdAt: ago(400) }));
    const empty = jest.fn(async () => []);
    const prisma = {
      person: { findMany: jest.fn(async () => people) },
      loginHistory: { groupBy: jest.fn(async () => [{ personId: 'a', _max: { createdAt: ago(2) } }, { personId: 'b', _max: { createdAt: ago(60) } }]) },
      prayerRequest: { groupBy: jest.fn(async () => [{ personId: 'c', _max: { createdAt: ago(120) } }]) },
      appointment: { groupBy: empty },
      eventRsvp: { groupBy: empty },
      testimony: { groupBy: empty },
      sermonProgress: { groupBy: jest.fn(async () => [{ personId: 'b', _max: { updatedAt: ago(10) } }]) },
    };
    const report = await new ReportsService(prisma as any).activity(now);
    expect(report.counts).toEqual({ active: 2, quiet: 0, away: 1, never: 1 });
    const b = report.people.find((p) => p.id === 'b')!;
    expect(b.daysQuiet).toBe(10);
    expect(b.lastSignIn).toEqual(ago(60));
    expect(report.people[0].id).toBe('d'); // never-seen first
  });
});

describe('server alerts', () => {
  it('emails each problem at most once an hour', async () => {
    const { AlertsService } = await import('../src/modules/notifications/alerts.service');
    const mail = { send: jest.fn(async () => true) };
    const notifications = { superAdmins: jest.fn(async () => [{ email: 'a@rccgcarlisle.org' }, { email: 'b@rccgcarlisle.org' }]) };
    const svc = new AlertsService(mail as any, notifications as any, { get: () => undefined } as any);
    const t = Date.parse('2026-12-03T12:00:00Z');
    expect(await svc.send('5xx GET /x', 'Server error', 'd', t)).toBe(true);
    expect(mail.send).toHaveBeenCalledTimes(2);
    expect(await svc.send('5xx GET /x', 'Server error', 'd', t + 10 * 60_000)).toBe(false);
    expect(await svc.send('5xx GET /x', 'Server error', 'd', t + 61 * 60_000)).toBe(true);
    expect(await svc.send('daily-jobs', 'Daily', 'd', t + 62 * 60_000)).toBe(true);
  });
});
