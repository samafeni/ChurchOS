import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import {
  childKey,
  householdMatchKey,
  makeGiftCode,
  normaliseAddressLine,
  normaliseGiftCode,
  normalisePostcode,
} from '../src/modules/families/family-match';
import { FamilyRegistrationService } from '../src/modules/families/family-registration.service';
import { PeopleService } from '../src/modules/people/people.service';
import { carlisleOnly, limelightOnly } from './church-only';

describe('family matching rules', () => {
  it('treats spacing, case and common abbreviations as the same address', () => {
    expect(normalisePostcode('ca1 2ue')).toBe('CA12UE');
    expect(normaliseAddressLine('12, Victoria Road.')).toBe(normaliseAddressLine('12 victoria rd'));
    expect(householdMatchKey('Okafor', 'CA1 2UE', '12 Victoria Road')).toBe(householdMatchKey(' okafor', 'ca12ue', '12, Victoria Rd'));
  });

  it('does not match a different surname, postcode or house', () => {
    const base = householdMatchKey('Okafor', 'CA1 2UE', '12 Victoria Road');
    expect(householdMatchKey('Okoro', 'CA1 2UE', '12 Victoria Road')).not.toBe(base);
    expect(householdMatchKey('Okafor', 'CA1 2UF', '12 Victoria Road')).not.toBe(base);
    expect(householdMatchKey('Okafor', 'CA1 2UE', '14 Victoria Road')).not.toBe(base);
  });

  it('needs all three parts to build a key', () => {
    expect(householdMatchKey('Okafor', '', '12 Victoria Road')).toBeNull();
    expect(householdMatchKey('Okafor', 'CA1 2UE', '')).toBeNull();
  });

  it('identifies the same child by first name and date of birth', () => {
    expect(childKey('Daniel', '2018-04-02')).toBe(childKey(' daniel ', new Date('2018-04-02T00:00:00Z')));
    expect(childKey('Daniel', '2018-04-02')).not.toBe(childKey('Daniel', '2019-04-02'));
  });

  carlisleOnly('makes readable gift codes and accepts them typed loosely', () => {
    const code = makeGiftCode();
    expect(code).toMatch(/^CPC-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
    expect(normaliseGiftCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code);
  });

  limelightOnly('makes readable Limelight gift codes and accepts them typed loosely', () => {
    const code = makeGiftCode();
    expect(code).toMatch(/^TLC-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
    expect(normaliseGiftCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code);
  });
});

function fakePrisma() {
  const families: any[] = [];
  const children: any[] = [];
  const people: any[] = [];
  let n = 0;
  return {
    families,
    children,
    people,
    family: {
      findFirst: jest.fn(async ({ where }) => families.find((f) => f.matchKey === where.matchKey) ?? null),
      findUnique: jest.fn(async ({ where }) => families.find((f) => f.id === where.id) ?? null),
      findUniqueOrThrow: jest.fn(async ({ where }) => families.find((f) => f.id === where.id)),
      create: jest.fn(async ({ data }) => {
        const f = { id: `f${++n}`, giftCode: null, giftCollectedAt: null, ...data };
        families.push(f);
        return f;
      }),
      update: jest.fn(async ({ where, data }) => Object.assign(families.find((f) => f.id === where.id), data)),
    },
    familyChild: {
      findMany: jest.fn(async ({ where }) => children.filter((c) => c.familyId === where.familyId)),
      create: jest.fn(async ({ data }) => {
        children.push(data);
        return data;
      }),
    },
    person: {
      update: jest.fn(async ({ where, data }) => Object.assign(people.find((p) => p.id === where.id) ?? {}, data)),
    },
    auditLog: { create: jest.fn() },
  };
}

describe('FamilyRegistrationService', () => {
  it('puts a second adult with the same surname and address into the same household', async () => {
    const prisma = fakePrisma();
    const svc = new FamilyRegistrationService(prisma as any);
    const addr = { addressLine1: '12 Victoria Road', postcode: 'CA1 2UE' };
    const f1 = await svc.placeInHousehold({ id: 'p1', parishId: 'x', lastName: 'Okafor', familyId: null }, addr);
    const f2 = await svc.placeInHousehold({ id: 'p2', parishId: 'x', lastName: 'Okafor', familyId: null }, { addressLine1: '12, Victoria Rd', postcode: 'ca12ue' });
    const f3 = await svc.placeInHousehold({ id: 'p3', parishId: 'x', lastName: 'Smith', familyId: null }, addr);
    expect(f2).toBe(f1);
    expect(f3).not.toBe(f1);
  });

  it('adds new children and reports ones already registered', async () => {
    const prisma = fakePrisma();
    const svc = new FamilyRegistrationService(prisma as any);
    const first = await svc.addChildren('f1', [{ firstName: 'Daniel', lastName: 'Okafor', dateOfBirth: '2018-04-02' }]);
    const second = await svc.addChildren('f1', [
      { firstName: 'daniel', lastName: 'Okafor', dateOfBirth: '2018-04-02' },
      { firstName: 'Grace', lastName: 'Okafor', dateOfBirth: '2020-09-15' },
    ]);
    expect(first).toEqual({ added: ['Daniel'], existing: [] });
    expect(second).toEqual({ added: ['Grace'], existing: ['daniel'] });
  });

  it('rejects anyone 18 or over as a child', async () => {
    const svc = new FamilyRegistrationService(fakePrisma() as any);
    await expect(svc.addChildren('f1', [{ firstName: 'Tom', lastName: 'X', dateOfBirth: '2000-01-01' }])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('issues one gift code per household and reuses it', async () => {
    const prisma = fakePrisma();
    const svc = new FamilyRegistrationService(prisma as any);
    const fam = await prisma.family.create({ data: { parishId: 'x', householdName: 'Okafor household' } });
    const a = await svc.ensureGiftCode(fam.id);
    const b = await svc.ensureGiftCode(fam.id);
    expect(a.giftCode).toBe(b.giftCode);
    expect(a.collected).toBe(false);
  });
});

describe('Public registration never leaks a stored record', () => {
  it('returns only a status for an email that is already registered without matching address', async () => {
    const prisma = {
      person: {
        findUnique: jest.fn(async () => ({
          id: 'p1',
          firstName: 'Grace',
          lastName: 'Okafor',
          email: 'grace@example.com',
          passwordHash: 'secret-hash',
          family: { id: 'f1', matchKey: 'okafor|CA12UE|12 victoria rd' },
        })),
      },
    };
    const reg = { addChildren: jest.fn(), ensureGiftCode: jest.fn() };
    const svc = new PeopleService(prisma as any, {} as any, {} as any, reg as any, {} as any);
    const result = await svc.createVisitor({ firstName: 'Someone', lastName: 'Else', email: 'grace@example.com', addressLine1: '1 Other St', postcode: 'CA1 1AA' } as any);
    expect(result).toEqual({ firstName: 'Someone', status: 'ALREADY_REGISTERED' });
    expect(JSON.stringify(result)).not.toContain('secret-hash');
    expect(reg.addChildren).not.toHaveBeenCalled();
    expect(reg.ensureGiftCode).not.toHaveBeenCalled();
  });

  it('asks for parent or guardian confirmation when children are added', async () => {
    const svc = new PeopleService({} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(
      svc.createVisitor({ firstName: 'A', lastName: 'B', email: 'a@b.c', children: [{ firstName: 'C', lastName: 'B', dateOfBirth: '2019-01-01' }] } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
