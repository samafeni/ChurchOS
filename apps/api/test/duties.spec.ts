import { DutiesService } from '../src/modules/duties/duties.service';

function make(o: { officer?: boolean; teams?: { name: string; isHod?: boolean; id?: string }[]; positions?: string[]; checklistTeams?: string[] }) {
  const prisma: any = {
    qaOfficer: { findUnique: async () => (o.officer ? { personId: 'x' } : null) },
    teamMembership: { findMany: async () => (o.teams ?? []).map((t) => ({ teamId: t.id ?? t.name, isHod: Boolean(t.isHod), team: { name: t.name, kind: 'DEPARTMENT' } })) },
    teamPositionHolder: { findMany: async () => (o.positions ?? []).map((teamId) => ({ position: { teamId } })) },
    qaChecklist: { findMany: async () => (o.checklistTeams ?? []).map((teamId) => ({ teamId })) },
  };
  return new DutiesService(prisma);
}

describe('Worker duties (portal menu)', () => {
  it('gives staff everything', async () => {
    expect(await make({}).forPerson('p', ['SUPER_ADMIN'])).toEqual({ attendance: true, serviceChecks: true, giftCheck: true });
  });
  it('shows attendance only to Ushers and Protocol', async () => {
    expect((await make({ teams: [{ name: 'Ushers' }] }).forPerson('p', ['WORKER'])).attendance).toBe(true);
    expect((await make({ teams: [{ name: 'Protocol Unit' }] }).forPerson('p', ['WORKER'])).attendance).toBe(true);
    expect((await make({ teams: [{ name: 'Choir' }] }).forPerson('p', ['WORKER'])).attendance).toBe(false);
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
