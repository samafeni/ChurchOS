import 'reflect-metadata';

// otplib ships ESM-only internals Jest can't load; TOTP isn't under test here.
jest.mock('otplib', () => ({ generateSecret: jest.fn(), generateURI: jest.fn(), verify: jest.fn() }));
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtStrategy } from '../src/modules/auth/strategies/jwt.strategy';
import { AuthService } from '../src/modules/auth/auth.service';
import { MailService } from '../src/modules/mail/mail.service';

const SECRET = 'test-secret';
const config = { get: (key: string) => (key === 'jwt.accessSecret' ? SECRET : undefined) } as any;

describe('JwtStrategy — only real access tokens are accepted', () => {
  const strategy = new JwtStrategy(config);

  it('accepts an access token', async () => {
    await expect(strategy.validate({ sub: 'p1', email: 'a@b.c', roles: ['MEMBER'] } as any)).resolves.toEqual({
      sub: 'p1',
      email: 'a@b.c',
      roles: ['MEMBER'],
    });
  });

  it('rejects the 2FA-pending login token (2FA bypass)', async () => {
    await expect(strategy.validate({ sub: 'p1', purpose: '2fa-pending' } as any)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a password-reset token', async () => {
    await expect(
      strategy.validate({ sub: 'p1', purpose: 'password-reset', pwf: 'x', roles: [] } as any),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('Password reset links are single-use', () => {
  function setup() {
    const person = { id: 'p1', email: 'pastor@example.org', firstName: 'Sam', passwordHash: 'old-hash' };
    const prisma: any = {
      person: {
        findUnique: jest.fn(async () => ({ ...person })),
        findFirst: jest.fn(async () => ({ ...person })),
        update: jest.fn(async ({ data }: any) => Object.assign(person, data)),
      },
      refreshToken: { updateMany: jest.fn(async () => ({ count: 0 })) },
    };
    let sentToken = '';
    const notifications: any = {
      sendPasswordResetEmail: jest.fn(async (_p: unknown, token: string) => {
        sentToken = token;
      }),
    };
    const service = new AuthService(prisma, new JwtService({}), config, notifications);
    return { service, prisma, notifications, token: () => sentToken };
  }

  it('emails a link, which works once and then stops working', async () => {
    const { service, notifications, token } = setup();
    await service.forgotPassword('pastor@example.org');
    expect(notifications.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

    await expect(service.resetPassword(token(), 'a-new-strong-password')).resolves.toBeUndefined();
    await expect(service.resetPassword(token(), 'another-password-123')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('does not reveal whether an account exists', async () => {
    const { service, prisma, notifications } = setup();
    prisma.person.findFirst.mockResolvedValueOnce(null);
    await expect(service.forgotPassword('nobody@example.org')).resolves.toBeUndefined();
    expect(notifications.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('rejects a normal access token used as a reset token', async () => {
    const { service } = setup();
    const accessLike = await new JwtService({}).signAsync({ sub: 'p1', roles: [] }, { secret: SECRET });
    await expect(service.resetPassword(accessLike, 'a-new-strong-password')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('MailService', () => {
  it('fills placeholders and blanks unknown ones', () => {
    expect(MailService.render('Hi {{ firstName }}, {{missing}}!', { firstName: 'Ruth' })).toBe('Hi Ruth, !');
  });

  it('never throws when email is not configured, and logs the attempt', async () => {
    const prisma: any = { emailLog: { create: jest.fn(async () => ({})) } };
    const mail = new MailService({ get: () => undefined } as any, prisma);
    await expect(
      mail.send({ to: 'a@b.c', subject: 's', body: 'b', templateKey: 'k' }),
    ).resolves.toBe(false);
    expect(prisma.emailLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED', templateKey: 'k' }) }),
    );
  });
});
