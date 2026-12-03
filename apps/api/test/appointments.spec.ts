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
    const svc = new AppointmentsService(prisma as any, {} as any, {} as any);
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
    const svc = new AppointmentsService(prisma as any, {} as any, {} as any);
    await expect(
      svc.book({ mode: 'IN_PERSON', scheduledAt: '2026-12-08T10:30:00Z', guestName: 'A', guestEmail: 'a@x.com' } as any),
    ).rejects.toThrow('no longer available');
  });
});
