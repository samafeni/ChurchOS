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
