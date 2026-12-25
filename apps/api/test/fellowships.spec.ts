import 'reflect-metadata';
import { MinistryTeamsService, fitsFellowship } from '../src/modules/ministry-teams/ministry-teams.service';

const now = new Date('2026-12-22T12:00:00Z');
const d = (s: string) => new Date(`${s}T00:00:00Z`);

const MEN = { ruleGender: 'MALE', ruleMarital: ['MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'], ruleMinAge: null, ruleMaxAge: null };
const WOMEN = { ...MEN, ruleGender: 'FEMALE' };
const YOUTH = { ruleGender: null, ruleMarital: [], ruleMinAge: 13, ruleMaxAge: 25 };

describe('fellowship rules', () => {
  it('married men and women; youth 13-25 married or not; missing details left out', () => {
    const marriedMan22 = { gender: 'MALE', maritalStatus: 'MARRIED', dateOfBirth: d('2004-06-01') };
    expect(fitsFellowship(MEN, marriedMan22, now)).toBe(true);
    expect(fitsFellowship(YOUTH, marriedMan22, now)).toBe(true);
    expect(fitsFellowship(WOMEN, marriedMan22, now)).toBe(false);
    expect(fitsFellowship(MEN, { gender: 'MALE', maritalStatus: 'SINGLE', dateOfBirth: d('1980-01-01') }, now)).toBe(false);
    expect(fitsFellowship(MEN, { gender: 'MALE', maritalStatus: 'WIDOWED', dateOfBirth: null }, now)).toBe(true);
    expect(fitsFellowship(WOMEN, { gender: 'FEMALE', maritalStatus: null, dateOfBirth: d('1980-01-01') }, now)).toBe(false);
    expect(fitsFellowship(YOUTH, { gender: 'FEMALE', maritalStatus: 'SINGLE', dateOfBirth: d('2013-12-22') }, now)).toBe(true); // 13 today
    expect(fitsFellowship(YOUTH, { gender: 'FEMALE', maritalStatus: 'SINGLE', dateOfBirth: d('2000-01-01') }, now)).toBe(false); // 26
    expect(fitsFellowship(YOUTH, { gender: 'MALE', maritalStatus: 'SINGLE', dateOfBirth: null }, now)).toBe(false);
    expect(fitsFellowship({ ruleGender: null, ruleMarital: [], ruleMinAge: null, ruleMaxAge: null }, marriedMan22, now)).toBe(false);
  });
});

function make(over: any = {}) {
  const prisma: any = {
    ministryTeam: { findMany: jest.fn(), findUniqueOrThrow: jest.fn(async () => ({ id: 't1', name: 'Choir', kind: 'DEPARTMENT', autoRule: null })) },
    teamMembership: {
      findUnique: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
      updateMany: jest.fn(async () => ({ count: 0 })),
      upsert: jest.fn(async () => ({})),
      createMany: jest.fn(async ({ data }: any) => ({ count: data.length })),
      deleteMany: jest.fn(async ({ where }: any) => ({ count: where.id?.in?.length ?? 1 })),
    },
    teamExclusion: { upsert: jest.fn(), deleteMany: jest.fn() },
    teamOverseer: { findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => data), deleteMany: jest.fn() },
    teamActivity: { create: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    teamAppointmentRequest: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'r1', ...data })), update: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    teamMeeting: { findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => ({ id: 'm1', ...data })), findFirst: jest.fn(), delete: jest.fn() },
    teamUnit: { findFirst: jest.fn(async () => ({ id: 'u1', name: 'Singers' })), findUnique: jest.fn(async () => ({ id: 'u1', name: 'Singers' })), findUniqueOrThrow: jest.fn(async () => ({ id: 'u1', name: 'Singers' })) },
    person: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ firstName: 'Ada', lastName: 'Obi' })), findUniqueOrThrow: jest.fn(async () => ({ id: 'x', firstName: 'Ada', lastName: 'Obi', email: 'a@x' })) },
    unitAttendance: { upsert: jest.fn(async ({ create }: any) => create) },
    $transaction: jest.fn(async (ops: any[]) => ops),
    ...over,
  };
  const notifications: any = { deliver: jest.fn(), portalUrl: 'https://x/portal', smsEnabled: true, superAdmins: jest.fn(async () => [{ id: 'sa', email: 'sa@x', firstName: 'Sam' }]) };
  return { svc: new MinistryTeamsService(prisma, {} as any, notifications), prisma, notifications };
}

describe('fellowship sync', () => {
  it('adds who fits, skips the excluded, removes only automatic non-leaders who no longer fit', async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findMany.mockResolvedValue([
      {
        id: 'men',
        autoRule: 'MEN',
        ...MEN,
        exclusions: [{ personId: 'p3' }],
        memberships: [
          { id: 'm1', personId: 'p1', autoPlaced: true, isHod: false, isUnitLeader: false }, // still fits: stays
          { id: 'm9', personId: 'p9', autoPlaced: true, isHod: false, isUnitLeader: false }, // now single: removed
          { id: 'm8', personId: 'p8', autoPlaced: true, isHod: false, isUnitLeader: true }, // leader: kept
          { id: 'm7', personId: 'p7', autoPlaced: false, isHod: false, isUnitLeader: false }, // added by hand: kept
        ],
      },
    ]);
    prisma.person.findMany.mockResolvedValue([
      { id: 'p1', gender: 'MALE', maritalStatus: 'MARRIED', dateOfBirth: null },
      { id: 'p2', gender: 'MALE', maritalStatus: 'MARRIED', dateOfBirth: d('1990-01-01') },
      { id: 'p3', gender: 'MALE', maritalStatus: 'MARRIED', dateOfBirth: null },
      { id: 'p9', gender: 'MALE', maritalStatus: 'SINGLE', dateOfBirth: null },
      { id: 'p8', gender: 'FEMALE', maritalStatus: null, dateOfBirth: null },
      { id: 'p7', gender: 'FEMALE', maritalStatus: null, dateOfBirth: null },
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
  it('can manage a group they oversee but not appoint its head; only a Super Admin can', async () => {
    const { svc, prisma } = make();
    prisma.teamOverseer.findUnique.mockResolvedValue({ teamId: 't1', personId: 'mic' });
    const a = await svc.access('t1', 'mic', ['MEMBER']);
    expect(a).toMatchObject({ isOverseer: true, canManage: true, canAppointHead: false, leaderNeedsApproval: false });
    await expect(svc.changeHod('t1', 'p2', { id: 'mic', roles: ['MEMBER'] })).rejects.toThrow('Only a Super Admin can appoint the head.');
    expect(prisma.teamAppointmentRequest.create).not.toHaveBeenCalled();

    prisma.teamOverseer.findUnique.mockResolvedValue(null);
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: true });
    await expect(svc.changeHod('t1', 'p2', { id: 'hod', roles: ['MEMBER'] })).rejects.toThrow('Only a Super Admin');

    const sa = await svc.access('t1', 'sa', ['SUPER_ADMIN']);
    expect(sa.canAppointHead).toBe(true);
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

describe('appointing the head', () => {
  it('a Super Admin can make anyone in the church the head (they join the group); not an under-18', async () => {
    const { svc, prisma } = make();
    prisma.$transaction = jest.fn(async (ops: any[]) => ops);
    prisma.teamMembership.updateMany = jest.fn(() => 'updateMany');
    prisma.teamMembership.upsert = jest.fn(() => 'upsert');
    prisma.person.findUnique.mockResolvedValue({ dateOfBirth: new Date('1990-01-01'), isMinor: false, email: 'x@y' });
    await expect(svc.changeHod('t1', 'outsider', { id: 'sa', roles: ['SUPER_ADMIN'] })).resolves.toEqual({ pending: false });
    expect(prisma.teamMembership.upsert.mock.calls[0][0]).toMatchObject({ where: { teamId_personId: { teamId: 't1', personId: 'outsider' } }, create: { isHod: true } });

    prisma.person.findUnique.mockResolvedValue({ dateOfBirth: null, isMinor: true, email: 'c@y' });
    await expect(svc.changeHod('t1', 'child', { id: 'sa', roles: ['SUPER_ADMIN'] })).rejects.toThrow('18 or over');
  });
});

describe('approvals', () => {
  it('an HOD request already waiting can still be approved by a Super Admin (not the Minister in Charge)', async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findUniqueOrThrow.mockResolvedValue({ id: 't1', name: 'Choir', kind: 'DEPARTMENT', overseers: [] });
    prisma.teamOverseer.findUnique.mockResolvedValue({ teamId: 't1', personId: 'mic' });
    prisma.teamAppointmentRequest.findFirst.mockResolvedValue({ id: 'r1', teamId: 't1', kind: 'HOD', personId: 'p2', unitId: null, requestedById: 'mic', status: 'PENDING' });
    await expect(svc.decideRequest('t1', 'r1', true, 'mic', ['MEMBER'])).rejects.toThrow('Super Admin');
    prisma.teamOverseer.findUnique.mockResolvedValue(null);
    prisma.teamMembership.findMany.mockResolvedValue([]);
    await expect(svc.decideRequest('t1', 'r1', true, 'sa', ['SUPER_ADMIN'])).resolves.toEqual({ status: 'APPROVED' });
    expect(prisma.teamAppointmentRequest.update.mock.calls[0][0].data.status).toBe('APPROVED');
  });

  it("an HOD's unit leader waits for approval; the Minister in Charge can approve it", async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findUniqueOrThrow.mockResolvedValue({ id: 't1', name: 'Choir', kind: 'DEPARTMENT', overseers: [{ personId: 'mic' }] });
    prisma.teamMembership.findUnique.mockImplementation(async ({ where }: any) =>
      where.teamId_personId.personId === 'hod' ? { isHod: true } : { id: 'm2', unitId: 'u1', isUnitLeader: false },
    );
    const r = await svc.setPlacement('t1', 'p2', { isUnitLeader: true }, 'hod', ['MEMBER']);
    expect(r).toMatchObject({ pending: true });
    expect(prisma.teamAppointmentRequest.create.mock.calls[0][0].data).toMatchObject({ kind: 'UNIT_LEADER', unitId: 'u1' });

    prisma.teamAppointmentRequest.findFirst.mockResolvedValue({ id: 'r1', teamId: 't1', kind: 'UNIT_LEADER', personId: 'p2', unitId: 'u1', requestedById: 'hod', status: 'PENDING' });
    prisma.teamOverseer.findUnique.mockResolvedValue({ teamId: 't1', personId: 'mic' });
    prisma.teamMembership.findUnique.mockResolvedValue(null);
    prisma.teamMembership.upsert = jest.fn(async () => ({}));
    await expect(svc.decideRequest('t1', 'r1', true, 'mic', ['MEMBER'])).resolves.toEqual({ status: 'APPROVED' });
    expect(prisma.teamMembership.upsert.mock.calls[0][0].update).toEqual({ unitId: 'u1', isUnitLeader: true });
  });

  it('only Super Admins manage positions', async () => {
    const { svc } = make();
    await expect(svc.addPosition('t1', 'Secretary', 'hod', ['ADMIN'])).rejects.toThrow('Pastor in Charge');
  });
});

describe('under-18s', () => {
  const minor = { id: 'k', email: 'k@x', firstName: 'Kemi', lastName: 'Ade', phone: '07700900009', notificationPreferences: null, dateOfBirth: d('2011-03-01'), guardianPersonId: 'g1', familyId: 'f1' };

  it('no one-to-one messages to under-18s', async () => {
    const { svc, prisma } = make();
    prisma.teamMembership.findUnique.mockImplementation(async ({ where }: any) => (where.teamId_personId.personId === 'hod' ? { isHod: true } : { id: 'mk' }));
    prisma.person.findUniqueOrThrow.mockResolvedValue(minor);
    await expect(svc.messageOne('t1', 'k', { subject: 'Hi', body: 'x' }, 'hod', ['MEMBER'])).rejects.toThrow('under-18s');
  });

  it("copies both parents into group messages to an under-18", async () => {
    const { svc, prisma, notifications } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: true });
    prisma.person.findMany
      .mockResolvedValueOnce([minor]) // recipients
      .mockResolvedValueOnce([{ id: 'g1', familyId: 'f1', dateOfBirth: d('1980-01-01') }, { id: 'g2', familyId: 'f1', dateOfBirth: d('1982-01-01') }]) // household heads
      .mockResolvedValueOnce([{ id: 'g1', email: 'g1@x', firstName: 'Ola' }, { id: 'g2', email: 'g2@x', firstName: 'Bisi' }]); // guardians
    await svc.message('t1', { subject: 'Practice', body: 'Saturday' }, 'hod', ['MEMBER']);
    const copies = notifications.deliver.mock.calls.filter((c: any) => c[1].templateKey === 'team.message.guardian');
    expect(copies.map((c: any) => c[0][0].id).sort()).toEqual(['g1', 'g2']);
    expect(copies[0][1].subject).toContain('copy for Kemi');
  });
});

describe('online meetings', () => {
  it('finds other bookings on the same Teams link at that time', async () => {
    const { svc, prisma } = make();
    prisma.teamMembership.findUnique.mockResolvedValue({ isHod: false, isUnitLeader: true, unitId: 'u1' });
    prisma.ministryTeam.findUniqueOrThrow.mockResolvedValue({ id: 't1', name: 'Choir', meetingLink: null });
    prisma.teamMeeting.findMany.mockResolvedValue([{ title: 'Planning', unitId: null, startsAt: new Date('2027-01-05T19:00:00Z'), endsAt: new Date('2027-01-05T20:00:00Z'), team: { name: 'Youth Fellowship' } }]);
    prisma.teamUnit.findMany = jest.fn(async () => []);
    const r = await svc.meetingClashes('t1', { unitId: 'u1', date: '2027-01-05', start: '19:30', minutes: 60 }, 'me', ['MEMBER']);
    expect(r.link).toContain('teams.microsoft.com');
    expect(r.clashes).toEqual([expect.objectContaining({ title: 'Planning', group: 'Youth Fellowship' })]);
    const where = prisma.teamMeeting.findMany.mock.calls[0][0].where;
    expect(where.startsAt.lt.toISOString()).toBe('2027-01-05T20:30:00.000Z');
    expect(where.endsAt.gt.toISOString()).toBe('2027-01-05T19:30:00.000Z');
    await expect(svc.meetingClashes('t1', { unitId: 'u2', date: '2027-01-05', start: '19:30' }, 'me', ['MEMBER'])).rejects.toThrow('unit leader');
  });
});

import { mergeNames, DEFAULT_MINISTRY_NAMES, setMinistryNames } from '../src/modules/ministry-teams/ministry-names';

describe('ministry names and Community Outreach', () => {
  afterEach(() => setMinistryNames({ ...DEFAULT_MINISTRY_NAMES }));

  it('uses saved names over the defaults; blank or odd values fall back', () => {
    const n = mergeNames({ community: 'Outreach', minister: '  ', headCommunity: 5 });
    expect(n.community).toBe('Outreach');
    expect(n.minister).toBe('Minister in Charge');
    expect(n.headCommunity).toBe('Coordinator');
  });

  it('a Super Admin renames; only changed names are saved', async () => {
    const { svc, prisma } = make();
    prisma.parishSettings = { findFirst: jest.fn(async () => ({ id: 's1', ministryNamesJson: null })), update: jest.fn() };
    const r = await svc.saveNames({ community: 'Outreach Teams', department: 'Department', unitLeader: '' });
    expect(prisma.parishSettings.update.mock.calls[0][0].data.ministryNamesJson).toEqual({ community: 'Outreach Teams' });
    expect(r.names.community).toBe('Outreach Teams');
    await expect(svc.saveNames({ minister: 'x'.repeat(41) })).rejects.toThrow('under 40');
  });

  it('a department can move to Community Outreach; an automatic fellowship cannot', async () => {
    const { svc, prisma } = make();
    prisma.ministryTeam.findUnique = jest.fn(async () => ({ id: 't1', name: 'Evangelism', kind: 'DEPARTMENT', autoRule: null }));
    prisma.ministryTeam.update = jest.fn(async ({ data }: any) => ({ id: 't1', name: 'Evangelism', kind: data.kind ?? 'DEPARTMENT' }));
    await svc.update('t1', { kind: 'COMMUNITY' }, 'sa');
    expect(prisma.ministryTeam.update.mock.calls[0][0].data.kind).toBe('COMMUNITY');
    expect(prisma.teamActivity.create.mock.calls[0][0].data.summary).toContain('moved the group from Department to Community Outreach');

    prisma.ministryTeam.findUnique = jest.fn(async () => ({ id: 't2', name: 'Men', kind: 'FELLOWSHIP', autoRule: 'MEN' }));
    await expect(svc.update('t2', { kind: 'DEPARTMENT' }, 'sa')).rejects.toThrow('stays a fellowship');
  });
});
