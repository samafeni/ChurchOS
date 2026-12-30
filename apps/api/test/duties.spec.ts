import { DutiesService } from '../src/modules/duties/duties.service';

function make(o: { officer?: boolean; teams?: { name: string; isHod?: boolean; id?: string; takesAttendance?: boolean }[]; positions?: string[]; checklistTeams?: string[] }) {
  const prisma: any = {
    qaOfficer: { findUnique: async () => (o.officer ? { personId: 'x' } : null) },
    teamMembership: { findMany: async () => (o.teams ?? []).map((t) => ({ teamId: t.id ?? t.name, isHod: Boolean(t.isHod), team: { kind: 'DEPARTMENT', takesAttendance: t.takesAttendance ?? /^\s*(ushers?|ushering|protocol)\b/i.test(t.name) } })) },
    teamPositionHolder: { findMany: async () => (o.positions ?? []).map((teamId) => ({ position: { teamId } })) },
    qaChecklist: { findMany: async () => (o.checklistTeams ?? []).map((teamId) => ({ teamId })) },
  };
  return new DutiesService(prisma);
}

describe('Worker duties (portal menu)', () => {
  it('gives Super Admins everything; Admins and MICs get service checks only for departments they lead', async () => {
    expect(await make({}).forPerson('p', ['SUPER_ADMIN'])).toEqual({ attendance: true, serviceChecks: true, giftCheck: true });
    expect(await make({}).forPerson('p', ['ADMIN'])).toEqual({ attendance: true, serviceChecks: false, giftCheck: true });
    expect((await make({ teams: [{ name: 'Media', isHod: true }], checklistTeams: ['Media'] }).forPerson('p', ['MINISTER_IN_CHARGE'])).serviceChecks).toBe(true);
  });
  it('shows attendance only to Ushers and Protocol', async () => {
    expect((await make({ teams: [{ name: 'Ushers' }] }).forPerson('p', ['WORKER'])).attendance).toBe(true);
    expect((await make({ teams: [{ name: 'Protocol Unit' }] }).forPerson('p', ['WORKER'])).attendance).toBe(true);
    expect((await make({ teams: [{ name: 'Choir' }] }).forPerson('p', ['WORKER'])).attendance).toBe(false);
    // It's the department's setting, not its name: a renamed department keeps the tab, and it can be switched off.
    expect((await make({ teams: [{ name: 'Welcome Team', takesAttendance: true }] }).forPerson('p', ['WORKER'])).attendance).toBe(true);
    expect((await make({ teams: [{ name: 'Ushers', takesAttendance: false }] }).forPerson('p', ['WORKER'])).attendance).toBe(false);
  });
  it('shows service checks only to QA officers and heads of checked departments', async () => {
    expect((await make({ teams: [{ name: 'Choir' }] }).forPerson('p', ['WORKER'])).serviceChecks).toBe(false);
    expect((await make({ teams: [{ name: 'Ushers' }], checklistTeams: ['Ushers'] }).forPerson('p', ['WORKER'])).serviceChecks).toBe(false);
    expect((await make({ teams: [{ name: 'Ushers', isHod: true }], checklistTeams: ['Ushers'] }).forPerson('p', ['WORKER'])).serviceChecks).toBe(true);
    expect((await make({ positions: ['Media'], checklistTeams: ['Media'] }).forPerson('p', ['WORKER'])).serviceChecks).toBe(true);
    expect((await make({ teams: [{ name: 'Choir', isHod: true }], checklistTeams: ['Ushers'] }).forPerson('p', ['WORKER'])).serviceChecks).toBe(false);
    expect(await make({ officer: true }).forPerson('p', ['MEMBER'])).toEqual({ attendance: true, serviceChecks: true, giftCheck: true });
  });
});
