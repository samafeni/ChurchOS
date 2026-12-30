import { countTeamsAttendance, tokenRoles, TeamsAttendanceService } from '../src/modules/attendance/teams-attendance.service';
import { midweekAttendanceDue } from '../src/modules/daily/daily-jobs.service';

const P = (id: string, firstName: string, lastName: string, gender: string, dob: string | null, email: string | null = null) =>
  ({ id, firstName, lastName, gender, email, dateOfBirth: dob ? new Date(dob) : null });
const people = [
  P('1', 'Samuel', 'Ejeh', 'MALE', '1985-01-01', 'samuel@x.org'),
  P('2', 'Grace', 'Bello', 'FEMALE', '1990-05-05'),
  P('3', 'Tolu', 'Ade', 'MALE', '2011-03-03'),
  P('4', 'Ada', 'Obi', 'NOT_SPECIFIED', null),
];
const at = new Date('2026-12-23T12:00:00Z');
const r = (name: string, email: string | null = null, id: string | null = null) => ({ identity: { id, displayName: name }, emailAddress: email });

describe('Teams attendance head-count', () => {
  it('matches our records by email and name, and counts the rest', () => {
    const c = countTeamsAttendance(
      [
        r('Sam E', 'Samuel@x.org', 'aad1'),
        r('Sis Grace Bello'),
        r('Tolu Ade'),
        r('Ada Obi'),
        r('Mrs Johnson'),
        r('Bro. Emeka'),
        r('iPhone'),
        r('+44 7700 900123'),
      ],
      people,
      at,
    );
    expect(c).toEqual({ men: 2, women: 2, teens: 1, children: 0, unidentified: 3, total: 8, matched: 4 });
  });

  it('counts someone joining twice once', () => {
    const c = countTeamsAttendance([r('Grace Bello', null, 'g1'), r('Grace Bello', null, 'g1'), r('Grace Bello (iPad)', null, 'g2')], people, at);
    expect(c.total).toBe(1);
    expect(c.women).toBe(1);
  });

  it('does not guess from an ambiguous name', () => {
    const twins = [...people, P('5', 'Grace', 'Bello', 'FEMALE', '2000-01-01')];
    expect(countTeamsAttendance([r('Grace Bello')], twins, at).unidentified).toBe(1);
  });

  it('runs on Wednesday evening only', () => {
    expect(midweekAttendanceDue({ weekday: 'Wed', hour: 20 })).toBe(true);
    expect(midweekAttendanceDue({ weekday: 'Wed', hour: 19 })).toBe(false);
    expect(midweekAttendanceDue({ weekday: 'Thu', hour: 21 })).toBe(false);
  });
});

describe('Teams attendance capture', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it('reads the report for that day and saves the counts', async () => {
    const calls: string[] = [];
    global.fetch = jest.fn(async (url: any) => {
      const u = String(url);
      calls.push(u);
      const json = (b: unknown) => ({ ok: true, status: 200, json: async () => b });
      if (u.includes('oauth2')) return json({ access_token: 't', expires_in: 3600 });
      if (u.includes('attendanceRecords')) return json({ value: [r('Grace Bello'), r('iPhone')] });
      if (u.includes('attendanceReports')) return json({ value: [
        { id: 'old', meetingStartDateTime: '2026-12-16T19:00:00Z', meetingEndDateTime: '2026-12-16T20:00:00Z' },
        { id: 'morning', meetingStartDateTime: '2026-12-23T06:00:00Z', meetingEndDateTime: '2026-12-23T06:30:00Z' },
        { id: 'rep', meetingStartDateTime: '2026-12-23T19:00:00Z', meetingEndDateTime: '2026-12-23T20:05:00Z' },
      ] });
      if (u.includes('onlineMeetings?')) return json({ value: [{ id: 'm1' }] });
      throw new Error(u);
    }) as any;
    const upsert = jest.fn(async (a: any) => ({ id: 'a1', ...a.create }));
    const prisma: any = {
      person: { findMany: jest.fn(async () => people) },
      parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
      attendanceRecord: { upsert },
      auditLog: { create: jest.fn() },
    };
    const cfg: Record<string, unknown> = { graph: { tenantId: 't', clientId: 'c', clientSecret: 's', sender: 'office@x.org' }, teamsOrganizer: 'pastor@x.org', churchTeamsLink: 'https://teams.microsoft.com/meet/123456?p=abc' };
    const svc = new TeamsAttendanceService(prisma, { get: (k: string) => k.split('.').reduce((o: any, p) => o?.[p], cfg) } as any);
    const out = await svc.capture('2026-12-23');
    expect(out?.count).toMatchObject({ total: 2, women: 1, unidentified: 1 });
    expect(calls.some((c) => c.includes('joinMeetingIdSettings') && c.includes('123456') && c.includes('pastor%40x.org'))).toBe(true);
    expect(calls.some((c) => c.includes('/attendanceReports/rep/attendanceRecords'))).toBe(true);
    expect(calls.some((c) => c.includes('/attendanceReports/old/'))).toBe(false);
    expect(calls.some((c) => c.includes('/attendanceReports/morning/'))).toBe(false); // the 6am call isn't midweek
    expect(upsert.mock.calls[0][0].create).toMatchObject({ service: 'Midweek service (Teams)', women: 1, unidentified: 1, total: 2 });
    expect(await svc.capture('2026-12-30')).toBeNull();
  });

  it('reads the permissions inside a Microsoft token, for the logs', () => {
    const t = ['x', Buffer.from(JSON.stringify({ roles: ['OnlineMeetings.Read.All'] })).toString('base64url'), 'y'].join('.');
    expect(tokenRoles(t)).toEqual(['OnlineMeetings.Read.All']);
    expect(tokenRoles('not-a-token')).toEqual([]);
  });

  it('tries each listed organiser until one owns the meeting', async () => {
    const calls: string[] = [];
    global.fetch = jest.fn(async (url: string) => {
      const u = String(url);
      calls.push(u);
      const json = (b: unknown, status = 200) => ({ ok: status < 400, status, json: async () => b, text: async () => JSON.stringify(b) });
      if (u.includes('oauth2')) return json({ access_token: 'a.e30.b', expires_in: 3600 });
      if (u.includes('/users/wrong/')) return json({ error: { code: 'Forbidden', message: '3003: User does not have access to lookup meeting' } }, 403);
      if (u.includes('onlineMeetings?')) return json({ value: [{ id: 'm2' }] });
      if (u.includes('attendanceReports')) return json({ value: [] });
      throw new Error(u);
    }) as any;
    const cfg: Record<string, unknown> = { graph: { tenantId: 't', clientId: 'c', clientSecret: 's' }, teamsOrganizer: 'wrong, right', churchTeamsLink: 'https://teams.microsoft.com/meet/123456?p=abc' };
    const svc = new TeamsAttendanceService({} as any, { get: (k: string) => k.split('.').reduce((o: any, p) => o?.[p], cfg) } as any);
    expect(await svc.capture('2026-12-30')).toBeNull();
    expect(calls.some((c) => c.includes('/users/right/onlineMeetings/m2/attendanceReports'))).toBe(true);
  });
});
