import { assignMemberNumber, backfillMemberNumbers } from '../src/common/member-number';
import { carlisleOnly } from './church-only';

function fakeDb(people: { id: string; memberNumber: string | null; email: string; createdAt: number }[], next = 20) {
  const seq = { nextValue: next };
  return {
    person: {
      findUnique: jest.fn(async ({ where }: any) => people.find((p) => p.id === where.id) ? { parishId: 'pa', ...people.find((p) => p.id === where.id) } : null),
      findFirst: jest.fn(async ({ where }: any) => people.find((p) => p.memberNumber === where.memberNumber) ?? null),
      findMany: jest.fn(async () => people.filter((p) => !p.memberNumber && !p.email.endsWith('@deleted.invalid')).sort((a, b) => a.createdAt - b.createdAt)),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const p = people.find((x) => x.id === where.id && x.memberNumber === null);
        if (!p) return { count: 0 };
        p.memberNumber = data.memberNumber;
        return { count: 1 };
      }),
    },
    numberSequence: { upsert: jest.fn(async () => ({ nextValue: ++seq.nextValue })) },
    $transaction: jest.fn(),
  } as any;
}

describe('member numbers', () => {
  carlisleOnly('gives the next number, keeps an existing one, skips taken numbers and deleted people', async () => {
    const people = [
      { id: 'pastor', memberNumber: 'RCCG-CPC-0001', email: 'p@x.org', createdAt: 1 },
      { id: 'old', memberNumber: 'RCCG-CPC-0020', email: 'o@x.org', createdAt: 2 },
      { id: 'a', memberNumber: null, email: 'a@x.org', createdAt: 3 },
      { id: 'b', memberNumber: null, email: 'b@x.org', createdAt: 4 },
      { id: 'gone', memberNumber: null, email: 'anonymized-1@deleted.invalid', createdAt: 5 },
    ];
    const db = fakeDb(people, 20);
    expect(await assignMemberNumber(db, 'pastor')).toBe('RCCG-CPC-0001');
    expect(await backfillMemberNumbers(db)).toBe(2);
    expect(people.find((p) => p.id === 'a')!.memberNumber).toBe('RCCG-CPC-0021'); // 0020 already taken
    expect(people.find((p) => p.id === 'b')!.memberNumber).toBe('RCCG-CPC-0022');
    expect(people.find((p) => p.id === 'gone')!.memberNumber).toBeNull();
  });
});
