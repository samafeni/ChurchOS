import { band, excellenceLabel, feedbackAreaFor, lateness, runningOrderTiming } from '../src/modules/qa/qa-score';
import { QaExcellenceService } from '../src/modules/qa/qa-excellence.service';

const at = (iso: string) => new Date(iso);

describe('Excellence scoring rules', () => {
  it('turns percentages and lateness into 1-5', () => {
    expect([band(1), band(0.9), band(0.75), band(0.5), band(0.2), band(null)]).toEqual([5, 4, 3, 2, 1, null]);
    expect([lateness(0), lateness(4), lateness(9), lateness(15), lateness(40)]).toEqual([5, 4, 3, 2, 1]);
    expect([excellenceLabel(4.6), excellenceLabel(3.8), excellenceLabel(2.9), excellenceLabel(1.5), excellenceLabel(null)]).toEqual(['Excellent', 'Good', 'Fair', 'Needs improvement', 'Not rated yet']);
  });

  it('links departments to the right part of the congregation feedback', () => {
    expect([feedbackAreaFor('Praise Team'), feedbackAreaFor('Ushers'), feedbackAreaFor('Sanctuary'), feedbackAreaFor('Media'), feedbackAreaFor('Junior Church')]).toEqual(['worship', 'welcome', 'cleanliness', 'sound', null]);
  });

  it('compares the running order with the plan', () => {
    const t = runningOrderTiming(at('2027-01-03T10:00:00Z'), [
      { label: 'Solemn service', plannedMinutes: 60, startedAt: at('2027-01-03T10:04:00Z') },
      { label: 'Praise and worship', plannedMinutes: 20, startedAt: at('2027-01-03T11:04:00Z') },
      { label: 'Sermon', plannedMinutes: 45, startedAt: at('2027-01-03T11:30:00Z') },
    ], at('2027-01-03T12:30:00Z'));
    expect(t.startDelay).toBe(4);
    expect(t.segments.map((s) => s.overMinutes)).toEqual([0, 6, 15]);
    expect(t.plannedEnd.toISOString()).toBe('2027-01-03T12:05:00.000Z');
    expect(t.endOverrun).toBe(25);
  });
});

describe('Feedback and scorecards', () => {
  const service = { id: 's1', parishId: 'p', kind: 'SUNDAY', name: 'Sunday service', startsAt: at('2027-01-03T10:00:00Z'), endsAt: at('2027-01-03T13:00:00Z'), endedAt: null };
  function make(officer = true) {
    const saved: any = {};
    const sent: any[] = [];
    const prisma: any = {
      parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p' })) },
      qaService: { findFirst: jest.fn(async () => service), findMany: jest.fn(async () => [service]) },
      qaFeedback: { findFirst: jest.fn(async () => null), create: jest.fn(async (a: any) => (saved.fb = a.data)), update: jest.fn(), findMany: jest.fn(async () => [{ welcome: 5, worship: 4, sound: null, cleanliness: 4, timing: 3, comment: null }, { welcome: 4, worship: 4, sound: null, cleanliness: 5, timing: 4, comment: null }]) },
      ministryTeam: { findUnique: jest.fn(async () => ({ id: 't1', name: 'Ushers' })) },
      qaChecklist: { findMany: jest.fn(async () => [{ id: 'c1', teamId: 't1', active: true, appliesTo: ['SUNDAY'], anchor: 'START', opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null, callMinutesBefore: 30 }]) },
      qaCheckRun: { findMany: jest.fn(async () => [{ serviceId: 's1', checklistId: 'c1', round: 0, submittedAt: at('2027-01-03T09:35:00Z'), results: [
        { status: 'PASS', rating: null, qaFailed: false }, { status: 'PASS', rating: null, qaFailed: false }, { status: 'PASS', rating: null, qaFailed: false }, { status: 'FAIL', rating: null, qaFailed: false }, { status: 'NA', rating: null, qaFailed: false },
      ] }]) },
      teamMembership: { findMany: jest.fn(async () => [{ personId: 'a' }, { personId: 'b' }]) },
      qaArrival: { findMany: jest.fn(async () => [{ personId: 'a', arrivedAt: at('2027-01-03T09:20:00Z') }, { personId: 'b', arrivedAt: at('2027-01-03T09:45:00Z') }]) },
      qaIssue: { findMany: jest.fn(async () => [{ createdAt: at('2027-01-03T09:35:00Z'), resolvedAt: at('2027-01-04T10:00:00Z') }]) },
      qaScorecard: { findUnique: jest.fn(async () => saved.card ?? null), upsert: jest.fn(async (a: any) => (saved.card = { ...a.create, ...a.update })), update: jest.fn() },
    };
    const qa: any = {
      ensureServices: jest.fn(async () => 'p'),
      isOfficer: jest.fn(async () => officer),
      canManageChecklists: jest.fn(async () => officer),
      ledTeamIds: jest.fn(async () => (officer ? [] : ['t1'])),
      teamLeaders: jest.fn(async () => [{ id: 'hod', email: 'h@x', firstName: 'Grace' }]),
      site: 'https://rccgcarlisle.org',
    };
    const notifications: any = { deliverNow: jest.fn(async (to: any[], m: any) => sent.push({ to: to.map((x) => x.id), ...m })) };
    return { svc: new QaExcellenceService(prisma, qa, notifications), saved, sent };
  }

  it('takes 1-5 feedback, from visitors too', async () => {
    const { svc, saved } = make();
    await expect(svc.giveFeedback(null, { worship: 7 } as any, at('2027-01-03T13:10:00Z'))).rejects.toThrow(/1 to 5/);
    await expect(svc.giveFeedback(null, {} as any, at('2027-01-03T13:10:00Z'))).rejects.toThrow(/at least one/);
    await svc.giveFeedback(null, { welcome: 5, worship: 4, comment: ' Lovely ' } as any, at('2027-01-03T13:10:00Z'));
    expect(saved.fb).toMatchObject({ serviceId: 's1', personId: null, welcome: 5, worship: 4, sound: null, comment: 'Lovely' });
  });

  it('works out a department scorecard from the month', async () => {
    const { svc } = make();
    const c = await svc.compute('t1', '2027-01', at('2027-01-31T12:00:00Z'));
    expect(c.auto.preparation).toEqual({ score: 5, basis: '1 of 1 readiness checklists done on time (100%)' });
    expect(c.auto.punctuality.score).toBe(2); // 1 of 2 on time
    expect(c.auto.quality.score).toBe(3.8); // 3 of 4 items (75% = 3) and congregation welcome 4.5
    expect(c.auto.teamwork).toEqual({ score: 5, basis: 'Starts at 5; the QA unit lowers it if needed' });
    expect(c.auto.accountability.score).toBe(5);
  });

  it('starts every department on 5/5 before anything is due', async () => {
    const { svc } = make();
    const prisma = (svc as any).prisma;
    prisma.qaService.findMany.mockResolvedValue([]);
    prisma.qaCheckRun.findMany.mockResolvedValue([]);
    prisma.qaIssue.findMany.mockResolvedValue([]);
    prisma.qaFeedback.findMany.mockResolvedValue([]);
    const c = await svc.compute('t1', '2027-01', at('2027-01-01T08:00:00Z'));
    expect(Object.values(c.auto).map((m) => m.score)).toEqual([5, 5, 5, 5, 5]);
    expect(c.auto.preparation.basis).toBe('Starts at 5 (no readiness checklists due this month)');
  });

  it('lets QA adjust, comment and share it with the head of department', async () => {
    const { svc, sent } = make();
    const card = await svc.saveScorecard({ sub: 'qa', roles: [] as any }, 't1', '2027-01', { overrides: { teamwork: 4 }, comment: 'Well done on readiness.', publish: true });
    expect(card.measures.find((m) => m.key === 'teamwork')).toMatchObject({ score: 4, adjusted: true });
    const scores = card.measures.map((m) => m.score).filter((x): x is number => x !== null);
    expect(card.overall).toBe(Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10);
    expect(sent[0].to).toEqual(['hod']);
    expect(sent[0].subject).toBe(`Ushers: January 2027 scorecard (${card.overall}/5, ${card.rating})`);
    await expect(svc.saveScorecard({ sub: 'qa', roles: [] as any }, 't1', '2027-01', { overrides: { teamwork: 9 } })).rejects.toThrow(/1 to 5/);
  });

  it('heads of department only see their card once shared, and can reply', async () => {
    const { svc } = make(false);
    await expect(svc.scorecard({ sub: 'hod', roles: [] as any }, 't1', '2027-01', at('2027-01-31T12:00:00Z'))).rejects.toThrow(/not been shared/);
  });
});
