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
    teamUnit: { findFirst: jest.fn(async () => ({ id: 'u1', name: 'Singers' })), findUniqueOrThrow: jest.fn(async () => ({ id: 'u1', name: 'Singers' })) },
    person: { findMany: jest.fn(async () => []), findUniqueOrThrow: jest.fn(async () => ({ firstName: 'Ada', lastName: 'Obi' })) },
    unitAttendance: { upsert: jest.fn(async ({ create }: any) => create) },
    ...over,
  };
  const notifications: any = { deliver: jest.fn(), portalUrl: 'https://x/portal' };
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
