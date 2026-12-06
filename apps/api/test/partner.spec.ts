import 'reflect-metadata';
import { PeopleService } from '../src/modules/people/people.service';

jest.mock('../src/common/member-number', () => ({ assignMemberNumber: jest.fn(async () => 'RCCG-CPC-0020'), backfillMemberNumbers: jest.fn(async () => 0) }));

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
  const familyRegistration: any = { issueGiftIfComplete: jest.fn(async () => ({ giftCode: null, newlyIssued: false, remaining: 1 })) };
  const svc = new PeopleService(prisma, {} as any, notifications, familyRegistration);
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

describe('household size and the welcome gift', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { FamilyRegistrationService } = require('../src/modules/families/family-registration.service');
  const make = (expectedSize: number | null, members: number, children: number, invited: number, giftCode: string | null = null) => {
    const prisma: any = {
      family: {
        findUniqueOrThrow: jest.fn(async ({ select }: any) =>
          select?._count ? { expectedSize, _count: { members, children } } : { giftCode, giftCollectedAt: null },
        ),
        update: jest.fn(async () => ({})),
      },
      householdInvite: { count: jest.fn(async () => invited) },
    };
    return new FamilyRegistrationService(prisma);
  };

  it('holds the gift until everyone is added', async () => {
    const r = await make(4, 1, 1, 0).issueGiftIfComplete('f');
    expect(r).toMatchObject({ giftCode: null, remaining: 2, newlyIssued: false });
  });

  it('issues it once the household is complete (an invited partner counts)', async () => {
    const r = await make(3, 1, 1, 1).issueGiftIfComplete('f');
    expect(r.newlyIssued).toBe(true);
    expect(r.giftCode).toMatch(/^CPC-/);
  });

  it('never takes back a code already issued', async () => {
    const r = await make(5, 1, 0, 0, 'CPC-AAA-BBB').issueGiftIfComplete('f');
    expect(r).toMatchObject({ giftCode: 'CPC-AAA-BBB', remaining: 4 });
  });
});
