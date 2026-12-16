import 'reflect-metadata';
import { FamiliesService } from '../src/modules/families/families.service';

const build = (giftCollectedAt: Date | null) => {
  const family = { id: 'f1', parishId: 'p', householdName: 'Test', giftCollectedAt, members: [{ id: 'm1' }], children: [{ id: 'c1' }] };
  const prisma: any = {
    family: { findUnique: jest.fn(async () => family), delete: jest.fn(() => 'del') },
    person: { updateMany: jest.fn(() => 'unlink') },
    familyChild: { deleteMany: jest.fn(() => 'kids') },
    householdInvite: { deleteMany: jest.fn(() => 'invites') },
    auditLog: { create: jest.fn(() => 'audit') },
    $transaction: jest.fn(async (ops: unknown[]) => ops),
  };
  return { svc: new FamiliesService(prisma, {} as any, {} as any), prisma };
};

describe('deleting a household', () => {
  it('unlinks the adults, removes children and invites, and records it', async () => {
    const { svc, prisma } = build(null);
    await expect(svc.remove('f1', 'admin')).resolves.toEqual({ deleted: true });
    expect(prisma.person.updateMany).toHaveBeenCalledWith({ where: { familyId: 'f1' }, data: { familyId: null, familyRole: null } });
    expect(prisma.familyChild.deleteMany).toHaveBeenCalled();
    expect(prisma.family.delete).toHaveBeenCalledWith({ where: { id: 'f1' } });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'family.deleted', actorPersonId: 'admin' }) }));
  });

  it('keeps a household that has redeemed its gift', async () => {
    const { svc, prisma } = build(new Date());
    await expect(svc.remove('f1', 'admin')).rejects.toThrow('redeemed');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
