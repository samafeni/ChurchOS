import 'reflect-metadata';
import { FamilyRegistrationService } from '../src/modules/families/family-registration.service';

const build = (people: { id: string; familyRole: string | null }[]) => {
  const prisma: any = {
    family: { findUniqueOrThrow: jest.fn(async () => ({ parishId: 'p' })), update: jest.fn(() => 'fam') },
    person: {
      findMany: jest.fn(async () => people.map((p) => ({ ...p, firstName: p.id }))),
      updateMany: jest.fn(() => 'old'),
      update: jest.fn(() => 'new'),
    },
    auditLog: { create: jest.fn(async () => ({})) },
    $transaction: jest.fn(async (ops: unknown[]) => ops),
  };
  const svc = Object.create(FamilyRegistrationService.prototype) as FamilyRegistrationService;
  (svc as any).prisma = prisma;
  return { svc, prisma };
};

describe('changing the head of household', () => {
  it('swaps a wife (head) and husband (partner)', async () => {
    const { svc, prisma } = build([{ id: 'wife', familyRole: 'HEAD' }, { id: 'husband', familyRole: 'SPOUSE' }]);
    await svc.transferHead('f1', 'husband', 'wife');
    expect(prisma.person.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['wife'] } }, data: { familyRole: 'SPOUSE' } });
    expect(prisma.person.update).toHaveBeenCalledWith({ where: { id: 'husband' }, data: { familyRole: 'HEAD' } });
    expect(prisma.family.update).toHaveBeenCalledWith({ where: { id: 'f1' }, data: { primaryContactId: 'husband' } });
    expect(prisma.auditLog.create).toHaveBeenCalled();
  });

  it('treats a husband who joined without a role as the partner', async () => {
    const { svc, prisma } = build([{ id: 'wife', familyRole: 'HEAD' }, { id: 'husband', familyRole: null }]);
    await svc.transferHead('f1', 'husband');
    expect(prisma.person.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['wife'] } }, data: { familyRole: 'SPOUSE' } });
  });

  it('refuses someone outside the household', async () => {
    const { svc } = build([{ id: 'wife', familyRole: 'HEAD' }]);
    await expect(svc.transferHead('f1', 'stranger')).rejects.toThrow('not in this household');
  });

  it('does nothing if they are already head', async () => {
    const { svc, prisma } = build([{ id: 'husband', familyRole: 'HEAD' }]);
    await svc.transferHead('f1', 'husband');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
