import 'reflect-metadata';
import { AppointmentsService } from '../src/modules/appointments/appointments.service';
import { londonToUtc } from '../src/common/time/london';

describe('appointment slots', () => {
  const tuesday = { id: 'r', dayOfWeek: 2, startTime: '10:00', endTime: '12:00', slotDurationMinutes: 60, bufferMinutes: 0, maxPerDay: null };

  it('offers UK-time slots, skipping taken ones and short notice', async () => {
    const taken = londonToUtc('2026-12-08', '11:00');
    const prisma = {
      appointmentAvailability: { findMany: jest.fn(async () => [tuesday]) },
      appointment: { findMany: jest.fn(async () => [{ scheduledAt: taken }]) },
    };
    const svc = new AppointmentsService(prisma as any, {} as any, {} as any, {} as any);
    const slots = await svc.freeSlots(new Date('2026-12-07T09:00:00Z'));
    expect(slots[0].startsAt).toBe('2026-12-08T10:00:00.000Z');
    expect(slots.map((s) => s.startsAt)).not.toContain(taken.toISOString());
    // summer time: 10:00 UK is 09:00 UTC
    expect(londonToUtc('2027-06-08', '10:00').toISOString()).toBe('2027-06-08T09:00:00.000Z');
  });

  it('refuses a time that is not free', async () => {
    const prisma = {
      appointmentAvailability: { findMany: jest.fn(async () => [tuesday]) },
      appointment: { findMany: jest.fn(async () => []) },
    };
    const svc = new AppointmentsService(prisma as any, {} as any, {} as any, {} as any);
    await expect(
      svc.book({ mode: 'IN_PERSON', scheduledAt: '2026-12-08T10:30:00Z', guestName: 'A', guestEmail: 'a@x.com' } as any),
    ).rejects.toThrow('no longer available');
  });
});

describe('monthly recurring events', () => {
  const { nextMonthlyOccurrence } = require('../src/modules/events/events.service');
  const twoHours = 2 * 3600_000;

  it('3rd Saturday 2-4pm, keeping UK time across summer time', () => {
    const from = new Date('2026-12-19T14:00:00Z');
    expect(nextMonthlyOccurrence('FREQ=MONTHLY;BYDAY=SA;BYSETPOS=3', from, twoHours, new Date('2026-12-19T16:30:00Z')).toISOString()).toBe('2027-01-16T14:00:00.000Z');
    // 3rd Saturday of April 2027 is the 17th, 2pm BST = 13:00 UTC
    expect(nextMonthlyOccurrence('FREQ=MONTHLY;BYDAY=SA;BYSETPOS=3', from, twoHours, new Date('2027-03-21T00:00:00Z')).toISOString()).toBe('2027-04-17T13:00:00.000Z');
  });

  it('last Saturday 6-9pm', () => {
    const from = new Date('2026-12-26T18:00:00Z');
    expect(nextMonthlyOccurrence('FREQ=MONTHLY;BYDAY=SA;BYSETPOS=-1', from, 3 * 3600_000, new Date('2026-12-26T21:30:00Z')).toISOString()).toBe('2027-01-30T18:00:00.000Z');
    expect(nextMonthlyOccurrence('FREQ=MONTHLY;BYDAY=SA;BYSETPOS=-1', from, 3 * 3600_000, new Date('2026-12-26T19:00:00Z')).toISOString()).toBe('2026-12-26T18:00:00.000Z');
  });
});

describe('yearly events', () => {
  it('Crossover Service moves to 31 December next year once finished', () => {
    const { nextYearlyOccurrence } = require('../src/modules/events/events.service');
    const from = new Date('2026-12-31T21:00:00Z');
    expect(nextYearlyOccurrence(from, 2 * 3600_000, new Date('2027-01-01T00:00:00Z')).toISOString()).toBe('2027-12-31T21:00:00.000Z');
    expect(nextYearlyOccurrence(from, 2 * 3600_000, new Date('2026-12-31T22:00:00Z')).toISOString()).toBe('2026-12-31T21:00:00.000Z');
  });
});
