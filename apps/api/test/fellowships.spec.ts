import 'reflect-metadata';
import { MinistryTeamsService, fitsFellowship } from '../src/modules/ministry-teams/ministry-teams.service';

const now = new Date('2026-12-22T12:00:00Z');
const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe('fellowship rules', () => {
  it("men and women 18+, youth 13-25 (so a young man is in both)", () => {
    const man22 = { gender: 'MALE', dateOfBirth: d('2004-06-01') };
    expect(fitsFellowship('MEN' as any, man22, now)).toBe(true);
    expect(fitsFellowship('YOUTH' as any, man22, now)).toBe(true);
    expect(fitsFellowship('WOMEN' as any, man22, now)).toBe(false);
    expect(fitsFellowship('MEN' as any, { gender: 'MALE', dateOfBirth: d('2010-01-01') }, now)).toBe(false); // 16
    expect(fitsFellowship('YOUTH' as any, { gender: 'FEMALE', dateOfBirth: d('2010-01-01') }, now)).toBe(true);
    expect(fitsFellowship('YOUTH' as any, { gender: 'FEMALE', dateOfBirth: d('2000-01-01') }, now)).toBe(false); // 26
    expect(fitsFellowship('WOMEN' as any, { gender: 'FEMALE', dateOfBirth: null }, now)).toBe(true); // adult assumed
    expect(fitsFellowship('YOUTH' as any, { gender: 'FEMALE', dateOfBirth: null }, now)).toBe(false);
    expect(fitsFellowship('MEN' as any, { gender: 'NOT_SPECIFIED', dateOfBirth: null }, now)).toBe(false);
  });
});

function make(over: any = {}) {
  const prisma: any = {
    ministryTeam: { findMany: jest.fn(), findUniqueOrThrow: jest.fn(async () => ({ id: 't1', name: 'Choir', kind: 'DEPARTMENT', autoRule: null })) },
    teamMembership: {
      findUnique: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async ({ data }: any) => ({ count: data.length })),
      deleteMany: jest.fn(async ({ where }: any) => ({ count: where.id?.in?.length ?? 1 })),
    },
    teamExclusion: { upsert: jest.fn(), deleteMany: jest.fn() },
    teamOverseer: { findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => data), deleteMany: jest.fn() },
    teamActivity: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    teamUnit: { findFirst: jest.fn(async () => ({ id: 'u1', name: 'Singers' })), findUniqueOrThrow: jest.fn(async () => ({ id: 'u1', name: 'Singers' })) },
    person: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ firstName: 'Ada', lastName: 'Obi' })), findUniqueOrThrow: jest.fn(async () => ({ id: 'x', firstName: 'Ada', lastName: 'Obi', email: 'a@x' })) },
    unitAttendance: { upsert: jest.fn(async ({ create }: any) => create) },
    $transaction: jest.fn(async (ops: any[]) => ops),
    ...over,
  };
  const notifications: any = { deliver: jest.fn(), portalUrl: 'https://x/portal', smsEnabled: true };
  return { svc: new MinistryTeamsService(prisma, {} as any, notifications), prisma, notifications };
}

describe('fellowship sync', () => {
  it('adds who fits, skips the excluded, removes only automatic non-leaders who no longer fit', async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findMany.mockResolvedValue([
      {
        id: 'men',
        autoRule: 'MEN',
        exclusions: [{ personId: 'p3' }],
        memberships: [
          { id: 'm1', personId: 'p1', autoPlaced: true, isHod: false, isUnitLeader: false }, // still fits: stays
          { id: 'm9', personId: 'p9', autoPlaced: true, isHod: false, isUnitLeader: false }, // now female: removed
          { id: 'm8', personId: 'p8', autoPlaced: true, isHod: false, isUnitLeader: true }, // leader: kept
          { id: 'm7', personId: 'p7', autoPlaced: false, isHod: false, isUnitLeader: false }, // added by hand: kept
        ],
      },
    ]);
    prisma.person.findMany.mockResolvedValue([
      { id: 'p1', gender: 'MALE', dateOfBirth: null },
      { id: 'p2', gender: 'MALE', dateOfBirth: d('1990-01-01') },
      { id: 'p3', gender: 'MALE', dateOfBirth: null },
      { id: 'p9', gender: 'FEMALE', dateOfBirth: null },
      { id: 'p8', gender: 'FEMALE', dateOfBirth: null },
      { id: 'p7', gender: 'FEMALE', dateOfBirth: null },
    ]);
    const r = await svc.syncFellowships(now);
    expect(prisma.teamMembership.createMany.mock.calls[0][0].data).toEqual([{ teamId: 'men', personId: 'p2', autoPlaced: true }]);
    expect(prisma.teamMembership.deleteMany.mock.calls[0][0].where.id.in).toEqual(['m9']);
    expect(r).toEqual({ added: 1, removed: 1 });
  });

  it('removing someone from an automatic fellowship keeps them out', async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findUniqueOrThrow.mockResolvedValue({ id: 'men', autoRule: 'MEN' });
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: true });
    await svc.removeMember('men', 'p5', { id: 'head', roles: ['MEMBER'] });
    expect(prisma.teamExclusion.upsert).toHaveBeenCalled();
  });
});

describe('group permissions', () => {
  it('a plain member cannot add people or search', async () => {
    const { svc, prisma } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: false, isUnitLeader: false });
    await expect(svc.addMember('t1', 'p2', { id: 'me', roles: ['MEMBER'] })).rejects.toThrow('head');
    await expect(svc.candidates('t1', 'ada', 'me', ['MEMBER'])).rejects.toThrow('head');
  });

  it('a unit leader can message only their own unit', async () => {
    const { svc, prisma, notifications } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: false, isUnitLeader: true, unitId: 'u1' });
    await expect(svc.message('t1', { subject: 'Hi', body: 'Rehearsal Saturday' }, 'me', ['MEMBER'])).rejects.toThrow('unit you lead');
    await expect(svc.message('t1', { subject: 'Hi', body: 'x', unitId: 'u2' }, 'me', ['MEMBER'])).rejects.toThrow('unit you lead');
    prisma.person.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await expect(svc.message('t1', { subject: 'Hi', body: 'Rehearsal Saturday', unitId: 'u1' }, 'me', ['MEMBER'])).resolves.toEqual({ sent: 2 });
    expect(notifications.deliver.mock.calls[0][1].subject).toBe('Singers (Choir): Hi');
  });

  it('unit attendance only counts people in the unit and refuses future dates', async () => {
    const { svc, prisma } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: false, isUnitLeader: true, unitId: 'u1' });
    prisma.teamMembership.findMany.mockResolvedValue([{ personId: 'a' }, { personId: 'b' }]);
    const r = await svc.saveUnitAttendance('t1', 'u1', { date: '2026-12-20', presentIds: ['a', 'zz', 'a'] }, 'me', ['MEMBER']);
    expect(r).toEqual({ date: '2026-12-20', present: 1, memberCount: 2 });
    await expect(svc.saveUnitAttendance('t1', 'u1', { date: '2099-01-01', presentIds: [] }, 'me', ['MEMBER'])).rejects.toThrow('future');
    await expect(svc.saveUnitAttendance('t1', 'u2', { date: '2026-12-20', presentIds: [] }, 'me', ['MEMBER'])).rejects.toThrow('unit leader');
  });
});

describe('Minister in Charge', () => {
  it('can manage and appoint the head of a group they oversee; an HOD cannot appoint the head', async () => {
    const { svc, prisma } = make();
    prisma.teamOverseer.findUnique.mockResolvedValue({ teamId: 't1', personId: 'mic' });
    const a = await svc.access('t1', 'mic', ['MEMBER']);
    expect(a).toMatchObject({ isOverseer: true, canManage: true, canAppointHead: true });

    prisma.teamOverseer.findUnique.mockResolvedValue(null);
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: true });
    await expect(svc.changeHod('t1', 'p2', { id: 'hod', roles: ['MEMBER'] })).rejects.toThrow('Minister in Charge');
  });

  it('becoming Minister in Charge is logged and the person is told', async () => {
    const { svc, prisma, notifications } = make();
    prisma.ministryTeam.findUnique = jest.fn(async () => ({ id: 't1', name: 'Protocol', kind: 'DEPARTMENT' }));
    await svc.addOverseer('t1', 'mic', 'admin');
    expect(prisma.teamOverseer.create).toHaveBeenCalledWith({ data: { teamId: 't1', personId: 'mic' } });
    expect(prisma.teamActivity.create.mock.calls[0][0].data.summary).toContain('made Ada Obi Minister in Charge');
    expect(notifications.deliver.mock.calls[0][1].subject).toBe('You are now Minister in Charge of Protocol');
  });

  it('logs unit attendance in the activity feed', async () => {
    const { svc, prisma } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: false, isUnitLeader: true, unitId: 'u1' });
    prisma.teamMembership.findMany.mockResolvedValue([{ personId: 'a' }]);
    prisma.teamUnit.findUnique = jest.fn(async () => ({ name: 'Singers' }));
    await svc.saveUnitAttendance('t1', 'u1', { date: '2026-12-20', presentIds: ['a'] }, 'me', ['MEMBER']);
    expect(prisma.teamActivity.create.mock.calls[0][0].data.summary).toContain('took Singers attendance for 20/12/2026: 1 of 1 present');
  });
});

describe('group texts', () => {
  it('adds a text only when asked for', async () => {
    const { svc, prisma, notifications } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: true });
    prisma.person.findMany.mockResolvedValue([{ id: 'a' }]);
    await svc.message('t1', { subject: 'Rehearsal', body: 'Saturday 4pm' }, 'me', ['MEMBER']);
    expect(notifications.deliver.mock.calls[0][1].sms).toBeUndefined();
    await svc.message('t1', { subject: 'Rehearsal', body: 'Saturday 4pm', sms: true }, 'me', ['MEMBER']);
    expect(notifications.deliver.mock.calls[1][1].sms).toContain('Choir: Rehearsal. Saturday 4pm');
    expect(notifications.deliver.mock.calls[1][1].sms).toContain('Stop texts:');
  });
});
