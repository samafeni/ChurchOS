import { arrivalOnTime, checklistRounds, roundState, serviceSlots } from '../src/modules/qa/qa-schedule';
import { GENERAL_PROGRAMME, QaService } from '../src/modules/qa/qa.service';
import { carlisleOnly, limelightOnly } from './church-only';

import { church } from '@churchos/church-config';

const at = (iso: string) => new Date(iso);
// Each church's own service times (church-config qa): Carlisle Wed 19:00 / Sun 10:00, Limelight Thu 18:30 / Sun 9:45.
const LIME = church.qa.midweek.weekday === 'Thu';

describe('QA schedule', () => {
  it('lists Sunday and midweek services in UK time, plus events', () => {
    // Tuesday 29/12/2026 (GMT)
    const slots = serviceSlots(at('2026-12-29T21:00:00Z'), [
      { id: 'e1', title: 'Crossover Night', startsAt: at('2026-12-31T22:00:00Z'), endsAt: at('2027-01-01T00:30:00Z') },
      { id: 'e2', title: 'Thanksgiving Service', startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T12:00:00Z') },
    ], 0, 7);
    expect(slots.filter((s) => s.kind !== 'NIGHT').map((s) => `${s.kind} ${s.startsAt.toISOString()}`)).toEqual([
      ...(LIME
        ? ['MIDWEEK 2026-12-31T18:30:00.000Z', 'EVENT 2026-12-31T22:00:00.000Z', 'SUNDAY 2027-01-03T09:45:00.000Z']
        : ['MIDWEEK 2026-12-30T19:00:00.000Z', 'EVENT 2026-12-31T22:00:00.000Z', 'SUNDAY 2027-01-03T10:00:00.000Z']),
    ]);
  });

  it('uses British Summer Time', () => {
    const [s] = serviceSlots(at('2027-06-05T12:00:00Z'), [], 0, 1).filter((x) => x.kind !== 'NIGHT'); // Saturday -> Sunday 06/06
    expect(s.startsAt.toISOString()).toBe(LIME ? '2027-06-06T08:45:00.000Z' : '2027-06-06T09:00:00.000Z');
  });

  it('opens 9:00, due 9:40 for a 10:00 service, and repeats during it', () => {
    const service = { startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z') };
    const [r0] = checklistRounds({ opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null }, service);
    expect([r0.opensAt.toISOString(), r0.dueAt.toISOString()]).toEqual(['2027-01-03T09:00:00.000Z', '2027-01-03T09:40:00.000Z']);
    const toilets = checklistRounds({ opensMinutesBefore: 0, dueMinutesBefore: -15, repeatEveryMinutes: 45 }, service);
    expect(toilets.map((r) => r.opensAt.toISOString().slice(11, 16))).toEqual(['10:00', '10:45', '11:30', '12:15']);
    expect(toilets[1].dueAt.toISOString().slice(11, 16)).toBe('11:00');
  });

  it('times after-service lists from the end, without repeats', () => {
    const service = { startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z') };
    const rounds = checklistRounds({ anchor: 'END', opensMinutesBefore: 15, dueMinutesBefore: -45, repeatEveryMinutes: 45 }, service);
    expect(rounds).toHaveLength(1);
    expect([rounds[0].opensAt.toISOString().slice(11, 16), rounds[0].dueAt.toISOString().slice(11, 16)]).toEqual(['12:45', '13:45']);
  });

  it('works out the state of a check', () => {
    const r = { round: 0, opensAt: at('2027-01-03T09:00:00Z'), dueAt: at('2027-01-03T09:40:00Z') };
    expect(roundState(r, null, at('2027-01-03T08:59:00Z'))).toBe('upcoming');
    expect(roundState(r, null, at('2027-01-03T09:30:00Z'))).toBe('open');
    expect(roundState(r, null, at('2027-01-03T09:41:00Z'))).toBe('overdue');
    expect(roundState(r, { submittedAt: at('2027-01-03T09:35:00Z'), verifiedAt: null }, at('2027-01-03T10:00:00Z'))).toBe('done');
    expect(roundState(r, { submittedAt: at('2027-01-03T09:45:00Z'), verifiedAt: null }, at('2027-01-03T10:00:00Z'))).toBe('late');
  });

  it('checks arrival against the earliest call time', () => {
    const start = at('2027-01-03T10:00:00Z');
    expect(arrivalOnTime(at('2027-01-03T09:20:00Z'), start, [30, 45]).onTime).toBe(false);
    expect(arrivalOnTime(at('2027-01-03T09:14:00Z'), start, [30, 45]).onTime).toBe(true);
    expect(arrivalOnTime(at('2027-01-03T09:25:00Z'), start, [30]).onTime).toBe(true);
  });
});

describe('QA checks', () => {
  const service = { id: 's1', parishId: 'p', kind: 'SUNDAY', name: 'Sunday service', startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z') };
  const checklist = { id: 'c1', name: 'Facilities readiness walk', teamId: 't1', rated: true, opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null, callMinutesBefore: 30, items: [{ id: 'i1', label: 'Toilets clean' }, { id: 'i2', label: 'Fire exits clear' }] };

  function make(opts: { officer?: boolean; hodOf?: string[] } = {}) {
    const issues: any[] = [];
    const prisma: any = {
      qaOfficer: { findUnique: jest.fn(async () => (opts.officer ? { personId: 'u' } : null)), findMany: jest.fn(async () => []) },
      teamMembership: { findMany: jest.fn(async () => (opts.hodOf ?? []).map((teamId) => ({ teamId }))) },
      teamPositionHolder: { findMany: jest.fn(async () => []) },
      qaService: { findUnique: jest.fn(async () => service) },
      qaChecklist: { findUnique: jest.fn(async () => checklist) },
      ministryTeam: { findMany: jest.fn(async () => [{ id: 't1', name: 'Ushers' }]) },
      qaCheckRun: { findUnique: jest.fn(async () => null), upsert: jest.fn(async (a: any) => ({ id: 'r1', ...a.create })) },
      qaCheckResult: { deleteMany: jest.fn(), createMany: jest.fn() },
      qaIssue: { findFirst: jest.fn(async () => null), create: jest.fn(async (a: any) => { issues.push(a.data); return a.data; }) },
    };
    const svc = new QaService(prisma, { get: () => 'secret' } as any, {} as any);
    return { svc, prisma, issues };
  }
  const member = { sub: 'u', roles: ['MEMBER'] as any };

  it('lets the head of the department fill it in, and nobody else', async () => {
    await expect(make({ hodOf: ['t1'] }).svc.form(member, 's1', 'c1', 0)).resolves.toBeTruthy();
    await expect(make().svc.form(member, 's1', 'c1', 0)).rejects.toThrow(/head of this department/);
    await expect(make({ officer: true }).svc.form(member, 's1', 'c1', 0)).resolves.toBeTruthy();
  });

  it('records the check and raises issues for failures and low scores', async () => {
    const { svc, issues } = make({ hodOf: ['t1'] });
    const out = await svc.submit(member, 's1', 'c1', 0, [
      { itemId: 'i1', status: 'PASS', rating: 2, note: 'No paper towels' },
      { itemId: 'i2', status: 'PASS', rating: 5 },
    ], null, at('2027-01-03T09:30:00Z'));
    expect(out).toMatchObject({ ok: true, onTime: true, issues: 1 });
    expect(issues[0]).toMatchObject({ title: 'Facilities readiness walk: Toilets clean', note: 'No paper towels', teamId: 't1' });
  });

  it('needs every item answered and a score on rated lists', async () => {
    const { svc } = make({ hodOf: ['t1'] });
    await expect(svc.submit(member, 's1', 'c1', 0, [{ itemId: 'i1', status: 'PASS', rating: 4 }], null, at('2027-01-03T09:30:00Z'))).rejects.toThrow(/every item/);
    await expect(svc.submit(member, 's1', 'c1', 0, [{ itemId: 'i1', status: 'PASS' }, { itemId: 'i2', status: 'NA' }], null, at('2027-01-03T09:30:00Z'))).rejects.toThrow(/score/);
  });

  it('handles Yes/No questions and tells the pastors about urgent ones', async () => {
    const { svc, issues, prisma } = make({ hodOf: ['t1'] });
    const questions = { ...checklist, rated: false, items: [
      { id: 'q1', label: 'Any lost or found items to report?', kind: 'YESNO', flagOn: true, urgent: false },
      { id: 'q2', label: 'Did anyone seem unwell?', kind: 'YESNO', flagOn: true, urgent: true },
      { id: 'q3', label: 'Was the ambience good?', kind: 'YESNO', flagOn: false, urgent: false },
    ] };
    prisma.qaChecklist.findUnique.mockResolvedValue(questions);
    const alerts: string[] = [];
    (svc as any).notifications = { alertPastors: jest.fn(async (subject: string) => alerts.push(subject)) };
    await expect(svc.submit(member, 's1', 'c1', 0, [{ itemId: 'q1', answer: true }, { itemId: 'q2', answer: false }, { itemId: 'q3', answer: true }], null, at('2027-01-03T09:30:00Z'))).rejects.toThrow(/few words/);
    const out = await svc.submit(member, 's1', 'c1', 0, [
      { itemId: 'q1', answer: true, note: 'Blue umbrella' },
      { itemId: 'q2', answer: true, note: 'Sister felt dizzy, given water' },
      { itemId: 'q3', answer: true },
    ], null, at('2027-01-03T09:30:00Z'));
    expect(out.issues).toBe(2);
    expect(issues.map((i) => i.title)).toEqual(['Facilities readiness walk: Any lost or found items to report?', 'Facilities readiness walk: Did anyone seem unwell?']);
    expect(alerts).toEqual(['Urgent from Facilities readiness walk: Did anyone seem unwell?']);
  });

  it('can still be filled in after the service, for up to a week (counted as late)', async () => {
    const { svc } = make({ hodOf: ['t1'] });
    const answers = [{ itemId: 'i1', status: 'PASS' as const, rating: 5 }, { itemId: 'i2', status: 'PASS' as const, rating: 5 }];
    await expect(svc.submit(member, 's1', 'c1', 0, answers, null, at('2027-01-05T20:00:00Z'))).resolves.toMatchObject({ ok: true, onTime: false });
    await expect(svc.submit(member, 's1', 'c1', 0, answers, null, at('2027-01-11T09:00:00Z'))).rejects.toThrow(/more than 7 days ago/);
  });

  it('does not open before its time', async () => {
    const { svc } = make({ hodOf: ['t1'] });
    await expect(svc.submit(member, 's1', 'c1', 0, [], null, at('2027-01-03T08:30:00Z'))).rejects.toThrow(/opens at 09:00/);
  });
});

describe('QA reminders and check-in', () => {
  const svcRow = { id: 's1', parishId: 'p', kind: 'SUNDAY', name: 'Sunday service', startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z') };
  const list = { id: 'c1', name: 'Ushers', teamId: 't1', opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null, callMinutesBefore: 30, items: [] };
  function make() {
    const sent: any[] = [];
    const prisma: any = {
      parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
      event: { findMany: jest.fn(async () => []) },
      qaService: { upsert: jest.fn(), findMany: jest.fn(async () => [svcRow]), findFirst: jest.fn(async () => svcRow) },
      qaChecklist: { findMany: jest.fn(async () => [list]) },
      qaCheckRun: { findMany: jest.fn(async () => []) },
      qaOfficer: { findMany: jest.fn(async () => [{ personId: 'qa1' }]) },
      teamMembership: { findMany: jest.fn(async (a: any) => (a.where.isHod ? [{ personId: 'hod1' }] : [{ teamId: 't1' }])) },
      teamPositionHolder: { findMany: jest.fn(async () => []) },
      person: { findMany: jest.fn(async (a: any) => a.where.id.in.map((id: string) => ({ id, email: `${id}@x`, firstName: id }))) },
      qaArrival: { upsert: jest.fn(async (a: any) => ({ arrivedAt: a.create.arrivedAt })) },
    };
    const notifications: any = { deliverNow: jest.fn(async (to: any[], m: any) => { sent.push({ to: to.map((p) => p.id), subject: m.subject }); }) };
    const svc = new QaService(prisma, { get: (k: string) => (k === 'frontendUrl' ? 'https://rccgcarlisle.org' : 'secret') } as any, notifications);
    return { svc, sent };
  }

  it('reminds the head of department at 9:20 and tells QA at 9:40 if still not done', async () => {
    const { svc, sent } = make();
    const claimed = new Set<string>();
    const claim = async (k: string) => (claimed.has(k) ? false : (claimed.add(k), true));
    await svc.remind(claim, at('2027-01-03T09:10:00Z'));
    expect(sent).toHaveLength(0);
    await svc.remind(claim, at('2027-01-03T09:21:00Z'));
    await svc.remind(claim, at('2027-01-03T09:31:00Z'));
    expect(sent).toEqual([{ to: ['hod1'], subject: 'Readiness check due 09:40: Ushers' }]);
    await svc.remind(claim, at('2027-01-03T09:41:00Z'));
    expect(sent[1]).toEqual({ to: ['qa1'], subject: 'Not ready: Ushers' });
  });

  it('checks a worker in with the door code and says if they were on time', async () => {
    const { svc } = make();
    const poster = await svc.checkinPoster({ sub: 'x', roles: ['SUPER_ADMIN'] as any });
    const k = new URL(poster.url).searchParams.get('k')!;
    expect(poster.svg).toContain('<svg');
    await expect(svc.checkin({ sub: 'w', roles: [] as any }, 'wrong', at('2027-01-03T09:20:00Z'))).rejects.toThrow(/not valid/);
    const r = await svc.checkin({ sub: 'w', roles: [] as any }, k, at('2027-01-03T09:25:00Z'));
    expect(r).toMatchObject({ service: 'Sunday service', onTime: true, worker: true });
    const late = await svc.checkin({ sub: 'w', roles: [] as any }, k, at('2027-01-03T09:35:00Z'));
    expect(late.onTime).toBe(false);
  });
});

describe('QA reports and department set-up', () => {
  const svc0 = { id: 's1', parishId: 'p', kind: 'SUNDAY', name: 'Sunday service', startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z') };
  const row = (o: any) => ({ round: 0, anchor: 'START', opensAt: at('2027-01-03T09:00:00Z'), dueAt: at('2027-01-03T09:40:00Z'), submittedAt: null, failed: 0, ...o });
  function make() {
    const sent: any[] = [];
    const prisma: any = {
      parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
      event: { findMany: jest.fn(async () => []) },
      qaService: { upsert: jest.fn(), findMany: jest.fn(async () => [svc0]), findUnique: jest.fn(async () => ({ endedAt: null })) },
      qaSegment: { findMany: jest.fn(async () => []) },
      qaFeedback: { findMany: jest.fn(async () => [{ welcome: 5, worship: 4, sound: 3, cleanliness: null, timing: 4, comment: 'Lovely service' }]) },
      qaChecklist: { findMany: jest.fn(async () => [
        { id: 'c1', teamId: 't1', anchor: 'START', opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null, items: [] },
        { id: 'c2', teamId: null, anchor: 'END', opensMinutesBefore: 15, dueMinutesBefore: -45, repeatEveryMinutes: null, items: [] },
      ]) },
      qaIssue: { findMany: jest.fn(async (a: any) => [{ title: 'Ushers: Any lost or found items to report?', note: 'Blue umbrella', status: 'OPEN', teamId: 't1' }].filter((i) => !a.where.teamId || i.teamId === a.where.teamId)) },
      qaOfficer: { findMany: jest.fn(async () => [{ personId: 'qa1' }]) },
      teamMembership: { findMany: jest.fn(async () => [{ personId: 'hod1' }]) },
      teamPositionHolder: { findMany: jest.fn(async () => []) },
      ministryTeam: { findMany: jest.fn(async () => [{ id: 't1', name: 'Ushers' }]) },
      person: { findMany: jest.fn(async (a: any) => a.where.id.in.map((id: string) => ({ id, email: `${id}@x`, firstName: id }))) },
    };
    const notifications: any = { superAdmins: jest.fn(async () => [{ id: 'pastor', email: 'pastor@x', firstName: 'Sam' }]), deliverNow: jest.fn(async (to: any[], m: any) => sent.push({ to: to.map((x) => x.id), subject: m.subject, body: m.body })) };
    const svc = new QaService(prisma, { get: (k: string) => (k === 'frontendUrl' ? 'https://rccgcarlisle.org' : 's') } as any, notifications);
    (svc as any).boardData = jest.fn(async () => ({
      service: svc0,
      summary: { readinessPercent: 50 },
      checks: [
        row({ name: 'Ushers', teamId: 't1', state: 'late', submittedAt: at('2027-01-03T09:48:00Z'), failed: 1 }),
        row({ name: 'Praise Team', teamId: 't2', state: 'overdue' }),
        row({ name: 'Media: after service', teamId: null, anchor: 'END', state: 'done', opensAt: at('2027-01-03T12:45:00Z') }),
      ],
      arrivals: { departments: [{ teamId: 't1', team: 'Ushers', onTime: 4, late: 1, notArrived: 1, members: 6 }] },
    }));
    return { svc, sent };
  }

  it('sends the full report to QA and the pastors, and each department its own, once', async () => {
    const { svc, sent } = make();
    const claimed = new Set<string>();
    const claim = async (k: string) => (claimed.has(k) ? false : (claimed.add(k), true));
    await svc.sendReports(claim, at('2027-01-03T13:50:00Z'));
    expect(sent).toHaveLength(0); // last check due 13:45, report at 14:00
    await svc.sendReports(claim, at('2027-01-03T14:01:00Z'));
    await svc.sendReports(claim, at('2027-01-03T14:11:00Z'));
    expect(sent.map((x) => x.to)).toEqual([['qa1', 'pastor'], ['hod1']]);
    expect(sent[0].subject).toBe('Service report: Sunday service, Sunday 03/01/2027 · 50% ready on time');
    expect(sent[0].body).toContain('Before the service: 1 of 2 done (0 on time).');
    expect(sent[0].body).toContain('Not done: Praise Team');
    expect(sent[0].body).toContain('After the service: 1 of 1 done.');
    expect(sent[0].body).toContain('Blue umbrella');
    expect(sent[0].body).toContain('Congregation feedback (1): Welcome and seating 5/5, Worship 4/5, Sound and screens 3/5, Starting and finishing on time 4/5');
    expect(sent[1].body).not.toContain('Congregation feedback');
    expect(sent[1].subject).toBe('Ushers report: Sunday service, Sunday 03/01/2027');
    expect(sent[1].body).not.toContain('Praise Team');
    expect(sent[1].body).toContain('Ushers: 4 on time, 1 late, 1 of 6 not checked in');
  });

  it('only Super Admins and QA officers can change checklists', async () => {
    const prisma: any = {
      qaOfficer: { findUnique: jest.fn(async ({ where }: any) => (where.personId === 'qa' ? { personId: 'qa' } : null)) },
      teamMembership: { findMany: jest.fn(async () => [{ teamId: 't1' }]) },
      teamPositionHolder: { findMany: jest.fn(async () => []) },
      qaChecklist: { findUnique: jest.fn(async () => ({ id: 'c', parishId: 'p', name: 'Ushers', _count: { runs: 2 } })), update: jest.fn(), delete: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const svc = new QaService(prisma, { get: () => 's' } as any, {} as any);
    const input: any = { name: 'X', teamId: 't1', appliesTo: ['SUNDAY'], opensMinutesBefore: 60, dueMinutesBefore: 20, callMinutesBefore: 30, items: [{ label: 'a' }] };
    const hod = { sub: 'h', roles: ['WORKER'] as any };
    const admin = { sub: 'a', roles: ['ADMIN'] as any };
    await expect(svc.saveChecklist(hod, 'c', input)).rejects.toThrow(/Only Super Admins and QA officers/);
    await expect(svc.saveChecklist(admin, 'c', input)).rejects.toThrow(/Only Super Admins and QA officers/);
    await expect(svc.deleteChecklist(hod, 'c')).rejects.toThrow(/Only Super Admins and QA officers/);
    await expect(svc.deleteChecklist({ sub: 'qa', roles: ['MEMBER'] as any }, 'c')).resolves.toMatchObject({ retired: true });
    expect(prisma.qaChecklist.update).toHaveBeenCalledWith({ where: { id: 'c' }, data: { active: false } });
  });

  it('only Super Admins and QA officers see the whole QAESD dashboard; HODs (even Admins) see their own department', async () => {
    const prisma: any = {
      qaOfficer: { findUnique: jest.fn(async ({ where }: any) => (where.personId === 'qa' ? { personId: 'qa' } : null)) },
      teamMembership: { findMany: jest.fn(async ({ where }: any) => (where.personId === 'hod' ? [{ teamId: 'ushers' }] : [])) },
      teamPositionHolder: { findMany: jest.fn(async () => []) },
      qaIssue: { findMany: jest.fn(async ({ where }: any) => [{ id: 'i', teamId: where.teamId ? 'ushers' : 'media', where }]) },
      ministryTeam: { findMany: jest.fn(async () => []) },
    };
    const svc = new QaService(prisma, { get: () => 's' } as any, {} as any);
    for (const who of [{ sub: 'qa', roles: ['MEMBER'] }, { sub: 'sa', roles: ['SUPER_ADMIN'] }]) expect(await svc.isOfficer(who as any)).toBe(true);
    for (const who of [{ sub: 'hod', roles: ['WORKER'] }, { sub: 'ad', roles: ['ADMIN'] }, { sub: 'mic', roles: ['MINISTER_IN_CHARGE'] }]) {
      expect(await svc.isOfficer(who as any)).toBe(false);
      await expect(svc.board(who as any, 'svc')).rejects.toThrow(/Only QA officers/);
      await expect(svc.checkinPoster(who as any)).rejects.toThrow(/Only QA officers/);
    }
    const hodIssues = await svc.issues({ sub: 'hod', roles: ['WORKER'] } as any);
    expect((hodIssues[0] as any).where).toMatchObject({ teamId: { in: ['ushers'] } });
    const adminIssues = await svc.issues({ sub: 'ad', roles: ['ADMIN'] } as any);
    expect((adminIssues[0] as any).where).toMatchObject({ teamId: { in: [] } });
  });
});

describe('First QA officers (church-config qa.officers)', () => {
  const make = (count: number, people: Record<string, { id: string }[]>) => {
    const prisma: any = {
      qaOfficer: { count: jest.fn(async () => count), upsert: jest.fn() },
      person: { findMany: jest.fn(async ({ where }: any) => people[(where.email?.equals ?? where.firstName?.equals ?? '').toLowerCase()] ?? []) },
    };
    return { prisma, svc: new QaService(prisma, { get: () => undefined } as any, {} as any) };
  };

  it('adds each named officer once, only when exactly one person matches', async () => {
    const names = church.qa.officers.map((o) => (o.email ?? o.firstName ?? '').toLowerCase());
    const { prisma, svc } = make(0, { [names[0]]: [{ id: 'a' }], [names[1]]: [{ id: 'b' }, { id: 'c' }] });
    await svc.onApplicationBootstrap();
    expect(prisma.qaOfficer.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.qaOfficer.upsert).toHaveBeenCalledWith({ where: { personId: 'a' }, create: { personId: 'a' }, update: {} });
  });

  it('leaves the list alone once there are officers (Super Admins manage it)', async () => {
    const { prisma, svc } = make(2, {});
    await svc.onApplicationBootstrap();
    expect(prisma.person.findMany).not.toHaveBeenCalled();
  });
});

describe('Night Prayers and church running orders (church-config qa.night, qa.programme)', () => {
  limelightOnly('holds Night Prayers every night 22:00-23:00, except when a special event takes its place', () => {
    const slots = serviceSlots(at('2026-12-29T21:00:00Z'), [
      { id: 'e1', title: 'Crossover Night', startsAt: at('2026-12-31T22:00:00Z'), endsAt: at('2027-01-01T00:30:00Z') },
    ], 0, 3);
    const nights = slots.filter((s) => s.kind === 'NIGHT');
    expect(nights.map((s) => s.startsAt.toISOString())).toEqual(['2026-12-29T22:00:00.000Z', '2026-12-30T22:00:00.000Z', '2027-01-01T22:00:00.000Z']);
    expect(nights[0].endsAt.toISOString()).toBe('2026-12-29T23:00:00.000Z');
    expect(slots.some((s) => s.kind === 'EVENT' && s.name === 'Crossover Night')).toBe(true);
  });

  limelightOnly('a service running through Night Prayers time takes its place, and the Night Prayers website event is not a second service', () => {
    const slots = serviceSlots(at('2026-12-31T12:00:00Z'), [
      { id: 'x', title: 'CROSS COVER SERVICE', startsAt: at('2026-12-31T21:00:00Z'), endsAt: at('2027-01-01T00:30:00Z') },
      { id: 'night-prayers', title: 'Night Prayers', startsAt: at('2026-12-31T22:00:00Z'), endsAt: at('2026-12-31T23:00:00Z') },
      { id: 'night-prayers', title: 'Night Prayers', startsAt: at('2027-01-01T22:00:00Z'), endsAt: at('2027-01-01T23:00:00Z') },
    ], 0, 1);
    expect(slots.map((s) => `${s.kind} ${s.name} ${s.startsAt.toISOString()}`)).toEqual([
      'MIDWEEK Midweek Empowerment Service 2026-12-31T18:30:00.000Z',
      'EVENT CROSS COVER SERVICE 2026-12-31T21:00:00.000Z',
      'NIGHT Night Prayers 2027-01-01T22:00:00.000Z',
    ]);
  });

  carlisleOnly('Carlisle holds no Night Prayers', () => {
    expect(serviceSlots(at('2026-12-29T21:00:00Z'), [], 0, 7).some((s) => s.kind === 'NIGHT')).toBe(false);
  });

  limelightOnly("each running order fills the service from opening to closing time", () => {
    const total = (k: 'SUNDAY' | 'MIDWEEK' | 'NIGHT') => (church.qa.programme?.[k] ?? []).reduce((n, i) => n + i.minutes, 0);
    expect(total('SUNDAY')).toBe(church.qa.sunday.minutes); // 09:45-12:30
    expect(total('MIDWEEK')).toBe(church.qa.midweek.minutes); // 18:30-20:30
    expect(total('NIGHT')).toBe(church.qa.night!.minutes); // 22:00-23:00
  });

  const seeded = (current: Record<string, { label: string; minutes: number }[]>, opts: { done?: boolean; nightLists?: number } = {}) => {
    const created: any[] = [];
    const prisma: any = {
      parish: { findFirst: jest.fn(async () => ({ id: 'par' })) },
      dailyJobRun: { findUnique: jest.fn(async () => (opts.done ? { job: 'x' } : null)), create: jest.fn() },
      qaProgrammeItem: {
        findMany: jest.fn(async ({ where }: any) => current[where.kind] ?? []),
        deleteMany: jest.fn((a: any) => ({ op: 'delete', ...a })),
        createMany: jest.fn((a: any) => (created.push(...a.data), { op: 'create' })),
      },
      qaChecklist: { count: jest.fn(async () => opts.nightLists ?? 0), create: jest.fn() },
      qaOfficer: { count: jest.fn(async () => 1) },
      $transaction: jest.fn(async (ops: any[]) => ops),
    };
    return { prisma, created, svc: new QaService(prisma, { get: () => undefined } as any, {} as any) };
  };

  limelightOnly('replaces the general running order with the church’s own, once', async () => {
    const { prisma, created, svc } = seeded({ SUNDAY: GENERAL_PROGRAMME.SUNDAY!, MIDWEEK: GENERAL_PROGRAMME.MIDWEEK! });
    await svc.onApplicationBootstrap();
    expect(created.filter((c) => c.kind === 'SUNDAY').map((c) => c.minutes).reduce((a, b) => a + b, 0)).toBe(165);
    expect(created.filter((c) => c.kind === 'MIDWEEK').map((c) => c.minutes).reduce((a, b) => a + b, 0)).toBe(120);
    expect(created.filter((c) => c.kind === 'NIGHT')).toHaveLength(3);
    expect(prisma.dailyJobRun.create).toHaveBeenCalledWith({ data: { job: 'qa-programme:SUNDAY', runDate: 'once' } });
    expect(prisma.qaChecklist.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ name: 'Night Prayers online', appliesTo: ['NIGHT'] }) }));
  });

  limelightOnly('never overwrites a running order the QA officers have edited, and runs only once', async () => {
    const edited = seeded({ SUNDAY: [{ label: 'Our own order', minutes: 165 }], MIDWEEK: GENERAL_PROGRAMME.MIDWEEK! });
    await edited.svc.onApplicationBootstrap();
    expect(edited.created.some((c) => c.kind === 'SUNDAY')).toBe(false);
    expect(edited.created.some((c) => c.kind === 'MIDWEEK')).toBe(true);

    const again = seeded({ SUNDAY: GENERAL_PROGRAMME.SUNDAY! }, { done: true });
    await again.svc.onApplicationBootstrap();
    expect(again.prisma.qaProgrammeItem.createMany).not.toHaveBeenCalled();
    expect(again.prisma.qaChecklist.create).not.toHaveBeenCalled();
  });

  carlisleOnly('Carlisle keeps its running orders and gets no Night Prayers checklist', async () => {
    const { prisma, svc } = seeded({ SUNDAY: GENERAL_PROGRAMME.SUNDAY! });
    await svc.onApplicationBootstrap();
    expect(prisma.qaProgrammeItem.createMany).not.toHaveBeenCalled();
    expect(prisma.qaChecklist.create).not.toHaveBeenCalled();
  });
});
