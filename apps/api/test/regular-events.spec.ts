import { church } from '@churchos/church-config';
import { EventsService, nextDailyOccurrence } from '../src/modules/events/events.service';
import { carlisleOnly, limelightOnly } from './church-only';

const at = (iso: string) => new Date(iso);

describe('Daily events (Night Prayers)', () => {
  it('moves on to the next night at the same UK time', () => {
    // Night Prayers 30/12/2026 22:00-23:00 GMT
    const s = at('2026-12-30T22:00:00Z');
    const e = at('2026-12-30T23:00:00Z');
    expect(nextDailyOccurrence(s, e, at('2026-12-31T10:00:00Z')).toISOString()).toBe('2026-12-31T22:00:00.000Z');
    expect(nextDailyOccurrence(s, e, at('2026-12-31T23:30:00Z')).toISOString()).toBe('2027-01-01T22:00:00.000Z');
  });

  it('keeps 10pm UK time when the clocks go forward', () => {
    // Saturday 27/03/2027 22:00 GMT; BST starts Sunday 28/03, so 10pm is 21:00 UTC
    const next = nextDailyOccurrence(at('2027-03-27T22:00:00Z'), at('2027-03-27T23:00:00Z'), at('2027-03-28T12:00:00Z'));
    expect(next.toISOString()).toBe('2027-03-28T21:00:00.000Z');
  });
});

describe("The church's regular events (church-config regularEvents)", () => {
  const make = (exists: boolean) => {
    const prisma: any = {
      parish: { findFirst: jest.fn(async () => ({ id: 'par' })) },
      event: { findUnique: jest.fn(async () => (exists ? { id: 'x' } : null)), create: jest.fn() },
    };
    return { prisma, svc: new EventsService(prisma, {} as any, {} as any, {} as any) };
  };

  limelightOnly('adds Night Prayers every night 22:00-23:00 online, on the church Teams meeting', async () => {
    const { prisma, svc } = make(false);
    await svc.onApplicationBootstrap();
    const data = prisma.event.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ id: 'recurring-night-prayers', title: 'Night Prayers', type: 'PRAYER_NIGHT', format: 'ONLINE', isRecurring: true, recurrenceRule: 'FREQ=DAILY', onlineJoinLink: church.teamsLink });
    expect(data.startsAt.toISOString()).toBe('2026-12-30T22:00:00.000Z');
    expect(data.endsAt.toISOString()).toBe('2026-12-30T23:00:00.000Z');
  });

  limelightOnly('never changes an event that is already there (staff edit it in Admin)', async () => {
    const { prisma, svc } = make(true);
    await svc.onApplicationBootstrap();
    expect(prisma.event.create).not.toHaveBeenCalled();
  });

  carlisleOnly('Carlisle adds none', async () => {
    const { prisma, svc } = make(false);
    await svc.onApplicationBootstrap();
    expect(prisma.event.create).not.toHaveBeenCalled();
  });
});
