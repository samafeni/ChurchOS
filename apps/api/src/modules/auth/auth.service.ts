import { joinedChurchData, parseJoinedMonth } from '../people/joined';
import { assignMemberNumber } from '../../common/member-number';
import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { generateSecret, generateURI, verify as verifyTotp } from 'otplib';
import * as qrcode from 'qrcode';
import { Person } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailChangePayload, JwtPayload, PendingTwoFactorPayload, PasswordResetPayload } from './jwt-payload.interface';
import { STAFF_ROLES, effectiveRoles } from '../../common/auth/staff-roles';
import { church } from '@churchos/church-config';

const BCRYPT_COST = 12;
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 30;
const REFRESH_TOKEN_DAYS = 30;
const PASSWORD_RESET_TTL = '30m';
const TWO_FACTOR_PENDING_TTL = '5m';

interface Access {
  roles: string[];
  staffSetupRequired?: boolean;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  private hashRefreshToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  private async signAccessToken(person: Pick<Person, 'id' | 'email'>, access: Access): Promise<string> {
    const payload: JwtPayload = {
      sub: person.id,
      email: person.email,
      roles: access.roles as JwtPayload['roles'],
      ...(access.staffSetupRequired ? { staffSetupRequired: true } : {}),
    };
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: '15m',
    });
  }

  private async issueTokens(person: Person, access: Access): Promise<IssuedTokens> {
    const accessToken = await this.signAccessToken(person, access);

    const refreshTokenRaw = randomBytes(64).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: {
        personId: person.id,
        tokenHash: this.hashRefreshToken(refreshTokenRaw),
        expiresAt,
      },
    });

    return { accessToken, refreshToken: refreshTokenRaw };
  }

  // Staff roles only count on accounts at the church's own email domain.
  // Roles that go into the access token. Staff roles need a church email,
  // and — when the church requires it — two-step sign-in set up first.
  private async rolesFor(person: Pick<Person, 'id' | 'email' | 'parishId' | 'twoFactorEnabled'>): Promise<Access> {
    const rows = await this.prisma.personRole.findMany({ where: { personId: person.id } });
    const roles = effectiveRoles(person.email, rows.map((r) => r.role));
    const isStaff = roles.some((r) => (STAFF_ROLES as readonly string[]).includes(r));
    if (!isStaff || person.twoFactorEnabled) return { roles };

    const settings = await this.prisma.parishSettings.findUnique({ where: { parishId: person.parishId } });
    if (!settings?.requireStaffTwoFactor) return { roles };
    return { roles: roles.filter((r) => !(STAFF_ROLES as readonly string[]).includes(r)), staffSetupRequired: true };
  }

  async login(
    email: string,
    password: string,
    context: { ipAddress?: string; userAgent?: string },
  ): Promise<{ requires2FA: true; loginToken: string } | ({ requires2FA: false } & IssuedTokens & { person: Person })> {
    // Emails are matched regardless of capitals (Esther.Onuoha@ = esther.onuoha@).
    const person =
      (await this.prisma.person.findFirst({ where: { email: { equals: email.trim(), mode: 'insensitive' } } })) ??
      (await this.prisma.person.findFirst({ where: { alternativeEmails: { has: email.trim().toLowerCase() } } }));
    if (!person || !person.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (person.lockedUntil && person.lockedUntil > new Date()) {
      throw new UnauthorizedException('Account locked due to repeated failed attempts — try again later');
    }

    const passwordValid = await bcrypt.compare(password, person.passwordHash);

    await this.prisma.loginHistory.create({
      data: {
        personId: person.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        successful: passwordValid,
      },
    });

    if (!passwordValid) {
      const failedLoginAttempts = person.failedLoginAttempts + 1;
      const lockedUntil =
        failedLoginAttempts >= LOCKOUT_THRESHOLD ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null;
      await this.prisma.person.update({
        where: { id: person.id },
        data: { failedLoginAttempts, lockedUntil },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.prisma.person.update({
      where: { id: person.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    if (person.twoFactorEnabled) {
      const pendingPayload: PendingTwoFactorPayload = { sub: person.id, purpose: '2fa-pending' };
      const loginToken = await this.jwt.signAsync(pendingPayload, {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: TWO_FACTOR_PENDING_TTL,
      });
      return { requires2FA: true, loginToken };
    }

    const access = await this.rolesFor(person);
    const tokens = await this.issueTokens(person, access);
    return { requires2FA: false, ...tokens, person };
  }

  async refresh(refreshTokenRaw: string): Promise<IssuedTokens> {
    const tokenHash = this.hashRefreshToken(refreshTokenRaw);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    // Rotate — the old token is single-use.
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });

    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: stored.personId } });
    const access = await this.rolesFor(person);
    return this.issueTokens(person, access);
  }

  async logout(refreshTokenRaw: string): Promise<void> {
    const tokenHash = this.hashRefreshToken(refreshTokenRaw);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // Short, non-reversible fingerprint of the current password hash. A reset
  // token carries this, so it stops working as soon as the password changes.
  private passwordFingerprint(passwordHash: string | null): string {
    return createHash('sha256').update(passwordHash ?? 'no-password-set').digest('hex').slice(0, 32);
  }

  // "Create an account". Always answers the same way so nobody can tell
  // whether an email is registered. Ownership of the email is proved by the
  // set-password link it receives; no password is accepted here.
  async register(dto: { firstName: string; lastName: string; email: string; phone?: string; joinedChurchOn?: string; gender?: 'MALE' | 'FEMALE'; maritalStatus?: string }): Promise<void> {
    const email = dto.email.trim().toLowerCase();
    let person = await this.prisma.person.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (!person) {
      const parish = await this.prisma.parish.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } });
      if (!parish) return;
      person = await this.prisma.person.create({
        data: {
          parishId: parish.id,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email,
          phone: dto.phone,
          gender: dto.gender,
          maritalStatus: dto.maritalStatus,
          referralCode: `${church.codes.referralPrefix}-${randomBytes(4).toString('hex').toUpperCase()}`,
          intakeNotes: { source: 'create-account' },
        },
      });
      await assignMemberNumber(this.prisma, person.id);
    } else if (!person.phone && dto.phone) {
      person = await this.prisma.person.update({ where: { id: person.id }, data: { phone: dto.phone } });
    }
    // An existing member saying when they joined: not treated as new.
    const joined = parseJoinedMonth(dto.joinedChurchOn);
    if (joined && !person.joinedChurchAt) {
      person = await this.prisma.person.update({ where: { id: person.id }, data: joinedChurchData(joined, person) });
    }
    const token = await this.signPasswordToken(person);
    await this.notifications.sendAccountSetupEmail(person, token, !!person.passwordHash);
  }

  private async signPasswordToken(person: Person): Promise<string> {
    const payload: PasswordResetPayload = {
      sub: person.id,
      purpose: 'password-reset',
      pwf: this.passwordFingerprint(person.passwordHash),
    };
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: PASSWORD_RESET_TTL,
    });
  }

  async forgotPassword(email: string): Promise<void> {
    // Emails are matched regardless of capitals (Esther.Onuoha@ = esther.onuoha@).
    const person = await this.prisma.person.findFirst({ where: { email: { equals: email.trim(), mode: 'insensitive' } } });
    // Always resolve without revealing whether the account exists.
    if (!person) return;

    const payload: PasswordResetPayload = {
      sub: person.id,
      purpose: 'password-reset',
      pwf: this.passwordFingerprint(person.passwordHash),
    };
    const token = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: PASSWORD_RESET_TTL,
    });

    // Never logged — only handed to the mailer, which puts it in the link.
    await this.notifications.sendPasswordResetEmail(person, token);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    let payload: PasswordResetPayload;
    try {
      payload = await this.jwt.verifyAsync<PasswordResetPayload>(token, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    if (payload.purpose !== 'password-reset' || typeof payload.pwf !== 'string') {
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    const person = await this.prisma.person.findUnique({ where: { id: payload.sub } });
    if (!person || this.passwordFingerprint(person.passwordHash) !== payload.pwf) {
      // Already used (password changed since the link was issued) or the
      // account no longer exists.
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    await this.prisma.person.update({
      where: { id: payload.sub },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });

    // A password change invalidates every existing session, not just this one.
    await this.prisma.refreshToken.updateMany({
      where: { personId: payload.sub, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // Change of sign-in email: a link goes to the NEW address, and the change
  // happens only when it is clicked, so a typo can't lock someone out and
  // nobody can move an account to an address they don't own.
  async requestEmailChange(personId: string, newEmailRaw: string): Promise<void> {
    const newEmail = newEmailRaw.trim().toLowerCase();
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    if (person.email.toLowerCase() === newEmail) throw new BadRequestException('That is already your email address.');
    const taken = await this.prisma.person.findFirst({ where: { email: { equals: newEmail, mode: 'insensitive' } } });
    if (taken) throw new BadRequestException('That email address is already used by another account.');

    const payload: EmailChangePayload = { sub: person.id, purpose: 'email-change', newEmail, oldEmail: person.email };
    const token = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: '24h' });
    await this.notifications.sendEmailChangeConfirmation(person, newEmail, token);
  }

  async confirmEmailChange(token: string): Promise<{ email: string }> {
    let payload: EmailChangePayload;
    try {
      payload = await this.jwt.verifyAsync<EmailChangePayload>(token, { secret: this.config.get<string>('jwt.accessSecret') });
    } catch {
      throw new BadRequestException('That link is invalid or has expired.');
    }
    if (payload.purpose !== 'email-change') throw new BadRequestException('That link is invalid or has expired.');

    const person = await this.prisma.person.findUnique({ where: { id: payload.sub } });
    if (!person || person.email !== payload.oldEmail) throw new BadRequestException('That link is invalid or has expired.');
    const taken = await this.prisma.person.findFirst({ where: { email: { equals: payload.newEmail, mode: 'insensitive' } } });
    if (taken) throw new BadRequestException('That email address is already used by another account.');

    await this.prisma.person.update({ where: { id: person.id }, data: { email: payload.newEmail } });
    // Sign out everywhere: the next sign-in uses the new address.
    await this.prisma.refreshToken.updateMany({ where: { personId: person.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.prisma.auditLog.create({
      data: {
        parishId: person.parishId,
        actorPersonId: person.id,
        action: 'person.email-changed',
        entityType: 'Person',
        entityId: person.id,
        beforeJson: { email: person.email },
        afterJson: { email: payload.newEmail },
      },
    });
    void this.notifications.sendEmailChangedNotice(person, payload.newEmail);
    return { email: payload.newEmail };
  }

  async beginTwoFactorEnrollment(personId: string): Promise<{ secret: string; qrDataUri: string }> {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    const secret = generateSecret();
    const otpauthUrl = generateURI({ issuer: 'ChurchOS', label: person.email, secret });
    const qrDataUri = await qrcode.toDataURL(otpauthUrl);

    // Stored but inert until confirmed via verifyTwoFactorEnrollment —
    // twoFactorEnabled stays false so a half-finished enrollment can't lock
    // the member out.
    await this.prisma.person.update({ where: { id: personId }, data: { twoFactorSecret: secret } });

    return { secret, qrDataUri };
  }

  async verifyTwoFactorEnrollment(personId: string, code: string): Promise<void> {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    const result = person.twoFactorSecret ? await verifyTotp({ secret: person.twoFactorSecret, token: code }) : undefined;
    if (!result?.valid) {
      throw new BadRequestException('Incorrect code');
    }
    await this.prisma.person.update({ where: { id: personId }, data: { twoFactorEnabled: true } });
  }

  async verifyTwoFactorLogin(loginToken: string, code: string): Promise<IssuedTokens> {
    let payload: PendingTwoFactorPayload;
    try {
      payload = await this.jwt.verifyAsync<PendingTwoFactorPayload>(loginToken, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('Login session expired — please sign in again');
    }
    if (payload.purpose !== '2fa-pending') {
      throw new UnauthorizedException('Login session expired — please sign in again');
    }

    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: payload.sub } });
    const result = person.twoFactorSecret ? await verifyTotp({ secret: person.twoFactorSecret, token: code }) : undefined;
    if (!result?.valid) {
      throw new BadRequestException('Incorrect code');
    }

    const access = await this.rolesFor(person);
    return this.issueTokens(person, access);
  }
}
