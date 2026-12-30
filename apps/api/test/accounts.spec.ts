import 'reflect-metadata';
jest.mock('otplib', () => ({ generateSecret: jest.fn(), generateURI: jest.fn(), verify: jest.fn() }));
import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { effectiveRoles, isChurchEmail } from '../src/common/auth/staff-roles';
import { AuthService } from '../src/modules/auth/auth.service';
import { PeopleService } from '../src/modules/people/people.service';
import { carlisleOnly, limelightOnly } from './church-only';

jest.mock('../src/common/member-number', () => ({ assignMemberNumber: jest.fn(async () => 'RCCG-CPC-0020'), backfillMemberNumbers: jest.fn(async () => 0) }));

describe('Super Admin only on church email accounts; other admin roles on any email', () => {
  carlisleOnly('recognises @rccgcarlisle.org addresses, case-insensitively', () => {
    expect(isChurchEmail('Pastor@RCCGCarlisle.org')).toBe(true);
    expect(isChurchEmail('someone@gmail.com')).toBe(false);
    expect(isChurchEmail('fake@rccgcarlisle.org.evil.com')).toBe(false);
  });

  limelightOnly('recognises @rccgtlcmanchester.org addresses, case-insensitively', () => {
    expect(isChurchEmail('Pastorate@RCCGTLCManchester.org')).toBe(true);
    expect(isChurchEmail('someone@gmail.com')).toBe(false);
    expect(isChurchEmail('fake@rccgtlcmanchester.org.evil.com')).toBe(false);
    expect(isChurchEmail('pastor@rccgcarlisle.org')).toBe(false);
  });

  it('drops staff roles from personal emails but keeps member and worker', () => {
    expect(effectiveRoles('a@gmail.com', ['SUPER_ADMIN', 'ADMIN', 'WORKER', 'MEMBER'])).toEqual(['ADMIN', 'WORKER', 'MEMBER']);
    expect(effectiveRoles('a@rccgcarlisle.org', ['ADMIN', 'MEMBER'])).toEqual(['ADMIN', 'MEMBER']);
  });

  it('refuses to make a personal email a Super Admin', async () => {
    const prisma = { person: { findUniqueOrThrow: jest.fn(async () => ({ id: 'p2', email: 'x@gmail.com', parishId: 'par' })) } };
    const svc = new PeopleService(prisma as any, {} as any, {} as any, {} as any, {} as any);
    await expect(svc.setRoles('p2', ['SUPER_ADMIN' as any], 'p1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stops a Super Admin removing their own Super Admin role', async () => {
    const prisma = { person: { findUniqueOrThrow: jest.fn(async () => ({ id: 'p1', email: 'pastor@rccgcarlisle.org', parishId: 'par' })) } };
    const svc = new PeopleService(prisma as any, {} as any, {} as any, {} as any, {} as any);
    await expect(svc.setRoles('p1', ['ADMIN' as any], 'p1')).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('Create an account', () => {
  const config = { get: (k: string) => (k === 'jwt.accessSecret' ? 'test' : undefined) } as any;

  it('creates a new person without a password and emails a set-password link', async () => {
    const prisma = {
      person: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }) => ({ id: 'new', passwordHash: null, ...data })) },
      parish: { findFirst: jest.fn(async () => ({ id: 'par' })) },
    };
    const notifications = { sendAccountSetupEmail: jest.fn() };
    const svc = new AuthService(prisma as any, new JwtService(), config, notifications as any);
    await svc.register({ firstName: 'Ada', lastName: 'Obi', email: 'Ada@Example.com' });
    expect(prisma.person.create.mock.calls[0][0].data.email).toBe('ada@example.com');
    expect(prisma.person.create.mock.calls[0][0].data).not.toHaveProperty('passwordHash');
    expect(notifications.sendAccountSetupEmail).toHaveBeenCalledWith(expect.objectContaining({ id: 'new' }), expect.any(String), false);
  });

  it('does not create a duplicate for someone who registered their family already', async () => {
    const prisma = {
      person: { findFirst: jest.fn(async () => ({ id: 'old', email: 'ada@example.com', passwordHash: null })), create: jest.fn() },
      parish: { findFirst: jest.fn() },
    };
    const notifications = { sendAccountSetupEmail: jest.fn() };
    const svc = new AuthService(prisma as any, new JwtService(), config, notifications as any);
    await svc.register({ firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com' });
    expect(prisma.person.create).not.toHaveBeenCalled();
    expect(notifications.sendAccountSetupEmail).toHaveBeenCalledWith(expect.objectContaining({ id: 'old' }), expect.any(String), false);
  });
});

describe('two-step sign-in for staff', () => {
  const config = { get: (k: string) => (k === 'jwt.accessSecret' ? 'test' : undefined) } as any;
  const staff = { id: 's1', email: 'admin@rccgcarlisle.org', parishId: 'par', twoFactorEnabled: false };
  const make = (required: boolean) => {
    const prisma = {
      personRole: { findMany: jest.fn(async () => [{ role: 'ADMIN' }, { role: 'MEMBER' }]) },
      parishSettings: { findUnique: jest.fn(async () => ({ requireStaffTwoFactor: required })) },
    };
    return new AuthService(prisma as any, new JwtService(), config, {} as any) as any;
  };

  it('keeps admin access while the switch is off', async () => {
    await expect(make(false).rolesFor(staff)).resolves.toEqual({ roles: ['ADMIN', 'MEMBER'] });
  });

  it('withholds admin access until two-step sign-in is set up, once required', async () => {
    await expect(make(true).rolesFor(staff)).resolves.toEqual({ roles: ['MEMBER'], staffSetupRequired: true });
    await expect(make(true).rolesFor({ ...staff, twoFactorEnabled: true })).resolves.toEqual({ roles: ['ADMIN', 'MEMBER'] });
  });
});

describe('changing sign-in email', () => {
  const config = { get: (k: string) => (k === 'jwt.accessSecret' ? 'test' : undefined) } as any;
  const person = { id: 'p1', email: 'old@x.com', firstName: 'Ada', parishId: 'par' };

  it('refuses an address another account already uses', async () => {
    const prisma = { person: { findUniqueOrThrow: jest.fn(async () => person), findFirst: jest.fn(async () => ({ id: 'p2' })) } };
    const svc = new AuthService(prisma as any, new JwtService(), config, {} as any);
    await expect(svc.requestEmailChange('p1', 'taken@x.com')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('changes the email only when the link sent to the new address is used', async () => {
    let token = '';
    const notifications = { sendEmailChangeConfirmation: jest.fn(async (_p, _e, t) => { token = t; }), sendEmailChangedNotice: jest.fn() };
    const prisma = {
      person: { findUniqueOrThrow: jest.fn(async () => person), findUnique: jest.fn(async () => person), findFirst: jest.fn(async () => null), update: jest.fn() },
      refreshToken: { updateMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const svc = new AuthService(prisma as any, new JwtService(), config, notifications as any);
    await svc.requestEmailChange('p1', 'New@X.com');
    expect(prisma.person.update).not.toHaveBeenCalled();
    expect(notifications.sendEmailChangeConfirmation.mock.calls[0][1]).toBe('new@x.com');

    await expect(svc.confirmEmailChange(token)).resolves.toEqual({ email: 'new@x.com' });
    expect(prisma.person.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { email: 'new@x.com' } });
    expect(notifications.sendEmailChangedNotice).toHaveBeenCalledWith(person, 'new@x.com');
  });
});
