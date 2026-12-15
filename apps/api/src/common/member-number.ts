import type { PrismaClient } from '@prisma/client';
import { church } from '@churchos/church-config';

type Db = Pick<PrismaClient, 'person' | 'numberSequence' | '$transaction'>;

const format = (n: number) => `${church.codes.memberPrefix}-${String(n).padStart(4, '0')}`;

// Gives a person the next church member number (e.g. RCCG-CPC-0021, …) if they
// don't have one yet. Safe to call more than once and from several places at
// the same time: the sequence row is incremented atomically and a person who
// already has a number keeps it.
export async function assignMemberNumber(db: Db, personId: string): Promise<string | null> {
  const person = await db.person.findUnique({ where: { id: personId }, select: { parishId: true, memberNumber: true, email: true } });
  if (!person) return null;
  if (person.memberNumber) return person.memberNumber;
  if (person.email?.endsWith('@deleted.invalid')) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const seq = await db.numberSequence.upsert({
      where: { parishId_type: { parishId: person.parishId, type: 'MEMBER' } },
      create: { parishId: person.parishId, type: 'MEMBER', nextValue: 21 },
      update: { nextValue: { increment: 1 } },
    });
    const number = format(seq.nextValue - 1);
    // Skip numbers already used (e.g. given by hand before the sequence existed).
    const taken = await db.person.findFirst({ where: { memberNumber: number }, select: { id: true } });
    if (taken) continue;
    const { count } = await db.person.updateMany({ where: { id: personId, memberNumber: null }, data: { memberNumber: number } });
    if (count) return number;
    const now = await db.person.findUnique({ where: { id: personId }, select: { memberNumber: true } });
    return now?.memberNumber ?? null; // someone else assigned it in the meantime
  }
  return null;
}

// Everyone without a number gets one, oldest first.
export async function backfillMemberNumbers(db: Db): Promise<number> {
  const missing = await db.person.findMany({
    where: { memberNumber: null, NOT: { email: { endsWith: '@deleted.invalid' } } },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  let given = 0;
  for (const p of missing) if (await assignMemberNumber(db, p.id)) given++;
  return given;
}
