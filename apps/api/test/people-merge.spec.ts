import { PeopleMergeService } from '../src/modules/people/people-merge.service';

describe('Merging duplicate person records', () => {
  const keep = { id: 'k', parishId: 'p', email: 'samuel.ejeh@rccgcarlisle.org', alternativeEmails: [], phone: '+447762164220', dateOfBirth: null, occupation: 'Engineer', createdAt: new Date('2026-12-02'), joinedChurchAt: null, memberNumber: 'RCCG-CPC-0020' };
  const dup = { id: 'd', parishId: 'p', email: 'BoSammie@gmail.com', alternativeEmails: [], phone: '+447762164220', dateOfBirth: new Date('1985-01-01'), occupation: 'Other', createdAt: new Date('2026-12-03'), joinedChurchAt: null, memberNumber: 'RCCG-CPC-0023' };

  it('moves everything, keeps one of any repeats, fills gaps, keeps the email and empties the numbered duplicate (numbers are permanent)', async () => {
    const sql: string[] = [];
    const tx: any = {
      $queryRawUnsafe: jest.fn(async (q: string) => {
        if (q.includes('pg_constraint')) return [{ tbl: '"Donation"', col: 'personId' }, { tbl: '"TeamMembership"', col: 'personId' }];
        return [{ ctid: '(0,1)' }, { ctid: '(0,2)' }];
      }),
      $executeRawUnsafe: jest.fn(async (q: string, ...args: unknown[]) => {
        sql.push(q);
        // Both are in the same fellowship: the bulk move clashes, and the first row clashes again.
        if (q.startsWith('UPDATE "TeamMembership"') && !q.includes('ctid')) throw new Error('unique');
        if (q.startsWith('UPDATE "TeamMembership"') && args[1] === '(0,1)') throw new Error('unique');
        return q.startsWith('UPDATE "Donation"') ? 3 : 1;
      }),
      person: { delete: jest.fn(), update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      person: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'k' ? keep : dup)) },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    const out = await new PeopleMergeService(prisma).merge('k', 'd', 'admin');
    expect(out.moved).toEqual({ '"Donation".personId': 3, '"TeamMembership".personId': 1 });
    expect(sql).toContain('DELETE FROM "TeamMembership" WHERE ctid = $1::tid');
    expect(tx.person.delete).not.toHaveBeenCalled();
    expect(tx.person.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'd' }, data: expect.objectContaining({ firstName: 'Merged', lastName: 'into RCCG-CPC-0020', email: 'merged-d@deleted.invalid', passwordHash: null, familyId: null }) }));
    expect(tx.person.update).toHaveBeenCalledWith({ where: { id: 'k' }, data: { dateOfBirth: dup.dateOfBirth, alternativeEmails: ['bosammie@gmail.com'] } });
  });

  it('refuses the same record twice', async () => {
    await expect(new PeopleMergeService({} as any).merge('k', 'k', 'a')).rejects.toThrow(/two different/);
  });
});
