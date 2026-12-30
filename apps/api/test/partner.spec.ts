import 'reflect-metadata';
import { PeopleService } from '../src/modules/people/people.service';
import { carlisleOnly } from './church-only';

jest.mock('../src/common/member-number', () => ({ assignMemberNumber: jest.fn(async () => 'RCCG-CPC-0020'), backfillMemberNumbers: jest.fn(async () => 0) }));

const me = { id: 'me', parishId: 'p', firstName: 'Ada', lastName: 'Okafor', email: 'ada@example.com', familyId: 'f1', familyRole: 'HEAD', addressLine1: '1 Road', postcode: 'CA1 1AA', address: '1 Road, CA1 1AA' };
const dto = { firstName: 'Ben', lastName: 'Okafor', email: 'Ben@Example.com', phone: '+447700900123', dateOfBirth: '1990-01-01', gender: 'MALE' as const, maritalStatus: 'MARRIED' };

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
  const svc = new PeopleService(prisma, {} as any, notifications, familyRegistration, {} as any);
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
  const make = (expectedSize: number | null, members: number, children: number, invited: number, giftCode: string | null = null, adultRecords?: any[]) => {
    const adults = adultRecords ?? Array.from({ length: members }, (_, i) => ({ firstName: `A${i}`, lastName: 'X', dateOfBirth: new Date('1990-01-01'), phone: '07700900000', email: `a${i}@x.com`, addressLine1: '1 Road' }));
    const prisma: any = {
      person: { findMany: jest.fn(async () => adults) },
      familyChild: { findMany: jest.fn(async () => Array.from({ length: children }, (_, i) => ({ firstName: `C${i}`, lastName: 'X', dateOfBirth: new Date('2015-01-01') }))) },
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

  carlisleOnly('issues it once everyone is really in the household', async () => {
    const r = await make(3, 2, 1, 0).issueGiftIfComplete('f');
    expect(r.newlyIssued).toBe(true);
    expect(r.giftCode).toMatch(/^CPC-/);
  });

  it('does not count an invited adult until they accept', async () => {
    const r = await make(3, 1, 1, 1).issueGiftIfComplete('f');
    expect(r).toMatchObject({ giftCode: null, remaining: 1, newlyIssued: false });
  });

  it('holds the gift while the household has not said how many live there', async () => {
    const r = await make(null, 1, 0, 0).issueGiftIfComplete('f');
    expect(r).toMatchObject({ giftCode: null, newlyIssued: false });
  });

  it('holds the gift while an adult has no date of birth', async () => {
    const adults = [
      { firstName: 'Ada', lastName: 'Okafor', dateOfBirth: new Date('1990-01-01'), phone: '07700900000', email: 'ada@x.com', addressLine1: '1 Road' },
      { firstName: 'Ben', lastName: 'Okafor', dateOfBirth: null, phone: '07700900001', email: 'ben@x.com', addressLine1: null },
    ];
    const svc = make(2, 2, 0, 0, null, adults);
    const r = await svc.issueGiftIfComplete('f');
    expect(r).toMatchObject({ giftCode: null, newlyIssued: false });
    expect(await svc.householdGaps('f')).toEqual(['Ben Okafor: date of birth']);
  });

  it('hides a code issued earlier while details are missing', async () => {
    const adults = [{ firstName: 'Ada', lastName: 'Okafor', dateOfBirth: null, phone: '07700900000', email: 'ada@x.com', addressLine1: '1 Road' }];
    const r = await make(1, 1, 0, 0, 'CPC-AAA-111', adults).issueGiftIfComplete('f');
    expect(r.giftCode).toBeNull();
  });

  it('needs a home address', async () => {
    const adults = [{ firstName: 'Ada', lastName: 'Okafor', dateOfBirth: new Date('1990-01-01'), phone: '07700900000', email: 'ada@x.com', addressLine1: null }];
    expect(await make(1, 1, 0, 0, null, adults).householdGaps('f')).toEqual(['Home address']);
  });

  it('issues it straight away for a household of one', async () => {
    const r = await make(1, 1, 0, 0).issueGiftIfComplete('f');
    expect(r.newlyIssued).toBe(true);
  });

  it('keeps an earlier code on record but hides it until the household is complete again', async () => {
    const hidden = await make(5, 1, 0, 0, 'CPC-AAA-BBB').issueGiftIfComplete('f');
    expect(hidden).toMatchObject({ giftCode: null, remaining: 4, newlyIssued: false });
    const shown = await make(1, 1, 0, 0, 'CPC-AAA-BBB').issueGiftIfComplete('f');
    expect(shown).toMatchObject({ giftCode: 'CPC-AAA-BBB', newlyIssued: false });
  });
});

describe('changing the household size', () => {
  const build = (expectedSize: number | null, giftCode: string | null = null) => {
    const prisma: any = {
      person: { findUniqueOrThrow: jest.fn(async () => ({ familyId: 'f1' })) },
      family: { findUniqueOrThrow: jest.fn(async () => ({ expectedSize, giftCode })), update: jest.fn(async () => ({})) },
    };
    const familyRegistration: any = { issueGiftIfComplete: jest.fn(async () => ({ giftCode: null, newlyIssued: false, remaining: 0 })) };
    const svc = new PeopleService(prisma, {} as any, {} as any, familyRegistration, {} as any);
    jest.spyOn(svc, 'getMyHousehold').mockResolvedValue({} as any);
    return { svc, prisma };
  };

  it('lets a member make the household bigger', async () => {
    const { svc, prisma } = build(2);
    await svc.setHouseholdSize('me', 4);
    expect(prisma.family.update).toHaveBeenCalledWith({ where: { id: 'f1' }, data: { expectedSize: 4 } });
  });

  it('stops a member dropping from 4 to 1 to release the gift early', async () => {
    const { svc, prisma } = build(4);
    await expect(svc.setHouseholdSize('me', 1)).rejects.toThrow('church office');
    expect(prisma.family.update).not.toHaveBeenCalled();
  });

  it('lets them choose any size the first time', async () => {
    const { svc, prisma } = build(null);
    await svc.setHouseholdSize('me', 1);
    expect(prisma.family.update).toHaveBeenCalled();
  });
});
