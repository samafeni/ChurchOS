import 'reflect-metadata';
import { PeopleService } from '../src/modules/people/people.service';

const me = { id: 'me', parishId: 'p', firstName: 'Ada', lastName: 'Okafor', email: 'ada@example.com', familyId: 'f1', familyRole: 'HEAD', addressLine1: '1 Road', postcode: 'CA1 1AA', address: '1 Road, CA1 1AA' };
const dto = { firstName: 'Ben', lastName: 'Okafor', email: 'Ben@Example.com', phone: '+447700900123' };

function setup(existing: any) {
  const prisma: any = {
    person: {
      findUniqueOrThrow: jest.fn(async () => me),
      findFirst: jest.fn(async () => existing),
      create: jest.fn(async ({ data }) => ({ id: 'ben', ...data })),
      update: jest.fn(async () => ({})),
    },
    householdInvite: { create: jest.fn(async () => ({})), findFirst: jest.fn(async () => null) },
    auditLog: { create: jest.fn(async () => ({})) },
  };
  const notifications: any = { sendPartnerAdded: jest.fn(), sendPartnerInvite: jest.fn() };
  const svc = new PeopleService(prisma, {} as any, notifications, {} as any);
  jest.spyOn(svc, 'getMyHousehold').mockResolvedValue({} as any);
  return { svc, prisma, notifications };
}

describe('add your partner', () => {
  it('adds a partner with no account straight to the household and tells them', async () => {
    const { svc, prisma, notifications } = setup(null);
    const r = await svc.addPartner('me', dto);
    expect(r.result).toBe('ADDED');
    expect(prisma.person.create.mock.calls[0][0].data).toMatchObject({ email: 'ben@example.com', familyId: 'f1', familyRole: 'SPOUSE', phone: '+447700900123' });
    expect(notifications.sendPartnerAdded).toHaveBeenCalledWith(expect.objectContaining({ id: 'ben' }), 'Ada Okafor');
  });

  it('invites a partner who already has an account instead of moving them', async () => {
    const { svc, prisma, notifications } = setup({ id: 'ben', email: 'ben@example.com', familyId: 'f9' });
    const r = await svc.addPartner('me', dto);
    expect(r.result).toBe('INVITED');
    expect(prisma.person.create).not.toHaveBeenCalled();
    expect(prisma.person.update).not.toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ben' } }));
    expect(notifications.sendPartnerInvite).toHaveBeenCalled();
  });

  it('refuses your own email', async () => {
    const { svc } = setup(null);
    await expect(svc.addPartner('me', { ...dto, email: 'ADA@example.com' })).rejects.toThrow("That's your own email");
  });
});
