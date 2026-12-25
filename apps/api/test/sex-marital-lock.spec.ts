import { ForbiddenException } from '@nestjs/common';
import { PeopleService } from '../src/modules/people/people.service';

// Only a Super Admin may change gender or marital status (22/12/2026).
describe('gender and marital status: Super Admin only', () => {
  function make(isSuper: boolean) {
    const prisma: any = {
      person: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({ gender: 'MALE', maritalStatus: 'SINGLE' }),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'p1', ...data })),
      },
      personRole: { findFirst: jest.fn().mockResolvedValue(isSuper ? { personId: 'a1' } : null) },
    };
    return { prisma, svc: new PeopleService(prisma, {} as any, {} as any, {} as any, {} as any) };
  }

  it('blocks an ordinary admin from changing them', async () => {
    const { svc, prisma } = make(false);
    await expect(svc.updateByIdAdmin('p1', { maritalStatus: 'MARRIED' }, 'a1')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.updateByIdAdmin('p1', { gender: 'FEMALE' as any }, 'a1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.person.update).not.toHaveBeenCalled();
  });

  it('lets an ordinary admin save other details when the values are unchanged', async () => {
    const { svc, prisma } = make(false);
    await svc.updateByIdAdmin('p1', { firstName: 'Ade', gender: 'MALE' as any, maritalStatus: 'SINGLE' }, 'a1');
    expect(prisma.person.update).toHaveBeenCalled();
  });

  it('lets a Super Admin change them', async () => {
    const { svc, prisma } = make(true);
    await svc.updateByIdAdmin('p1', { maritalStatus: 'MARRIED' }, 'a1');
    expect(prisma.person.update.mock.calls[0][0].data.maritalStatus).toBe('MARRIED');
  });
});
