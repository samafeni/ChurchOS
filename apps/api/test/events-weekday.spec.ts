import { nextWeekdayOccurrence } from '../src/modules/events/events.service';

describe('Monday-to-Friday events (Tongues & Declaration call)', () => {
  const days = ['MO', 'TU', 'WE', 'TH', 'FR'];
  const start = new Date('2026-12-31T06:00:00Z'); // Thursday 6am (GMT)
  const half = 30 * 60 * 1000;
  it('moves to the next weekday, skipping the weekend, at the same UK time', () => {
    expect(nextWeekdayOccurrence(start, days, half, new Date('2026-12-31T06:31:00Z'))!.toISOString()).toBe('2027-01-01T06:00:00.000Z'); // Friday
    expect(nextWeekdayOccurrence(new Date('2027-01-01T06:00:00Z'), days, half, new Date('2027-01-01T07:00:00Z'))!.toISOString()).toBe('2027-01-04T06:00:00.000Z'); // Monday
  });
  it('keeps 6am UK time across the clocks going forward', () => {
    expect(nextWeekdayOccurrence(new Date('2027-03-26T06:00:00Z'), days, half, new Date('2027-03-26T07:00:00Z'))!.toISOString()).toBe('2027-03-29T05:00:00.000Z'); // BST
  });
});
