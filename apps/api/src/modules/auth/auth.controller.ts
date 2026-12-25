import { Throttle } from '@nestjs/throttler';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  NotImplementedException,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Verify2faDto } from './dto/verify-2fa.dto';
import { ChangeEmailDto, ConfirmEmailDto } from './dto/change-email.dto';
import { JwtPayload } from './jwt-payload.interface';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { ParishesService } from '../parishes/parishes.service';

const REFRESH_COOKIE = 'refreshToken';
const SIGNED_IN_COOKIE = 'signedIn';
const REFRESH_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly parishes: ParishesService,
  ) {}

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      secure: this.config.get<string>('nodeEnv') === 'production',
      sameSite: 'lax',
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
    // A harmless flag the public website can read, so it shows "My portal"
    // instead of "Sign in" without touching the (httpOnly) refresh token.
    res.cookie(SIGNED_IN_COOKIE, '1', {
      httpOnly: false,
      secure: this.config.get<string>('nodeEnv') === 'production',
      sameSite: 'lax',
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }

  private clearSessionCookies(res: Response) {
    res.clearCookie(REFRESH_COOKIE);
    res.clearCookie(SIGNED_IN_COOKIE);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto.email, dto.password, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if (result.requires2FA) {
      return { requires2FA: true, loginToken: result.loginToken };
    }

    this.setRefreshCookie(res, result.refreshToken);
    const { passwordHash: _omit, twoFactorSecret: _omit2, ...person } = result.person;
    return { accessToken: result.accessToken, person };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('2fa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyTwoFactor(
    @Body() dto: Verify2faDto,
    @Headers('authorization') authHeader: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Two distinct callers share this one endpoint (see docs/api/openapi.yaml):
    // a not-yet-fully-authenticated login completing its second factor
    // (loginToken present, no bearer token needed), or an already-logged-in
    // member confirming a brand new 2FA enrollment (bearer token required,
    // since @Public() means JwtAuthGuard never populated req.user for us).
    if (dto.loginToken) {
      const tokens = await this.authService.verifyTwoFactorLogin(dto.loginToken, dto.code);
      this.setRefreshCookie(res, tokens.refreshToken);
      return { accessToken: tokens.accessToken };
    }

    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    if (!bearer) throw new UnauthorizedException('Missing loginToken or Authorization header');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(bearer, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    await this.authService.verifyTwoFactorEnrollment(payload.sub, dto.code);
    return { confirmed: true };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('email/change')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestEmailChange(@Body() dto: ChangeEmailDto, @CurrentPerson() person: JwtPayload) {
    await this.authService.requestEmailChange(person.sub, dto.newEmail);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('email/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmEmailChange(@Body() dto: ConfirmEmailDto) {
    return this.authService.confirmEmailChange(dto.token);
  }

  @Post('2fa/enable')
  @HttpCode(HttpStatus.OK)
  async enableTwoFactor(@CurrentPerson() person: JwtPayload) {
    return this.authService.beginTwoFactorEnrollment(person.sub);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) {
      res.clearCookie(SIGNED_IN_COOKIE);
      throw new UnauthorizedException('No refresh token presented');
    }

    let tokens: Awaited<ReturnType<AuthService['refresh']>>;
    try {
      tokens = await this.authService.refresh(token);
    } catch (err) {
      if (err instanceof UnauthorizedException) this.clearSessionCookies(res);
      throw err;
    }
    this.setRefreshCookie(res, tokens.refreshToken);
    return { accessToken: tokens.accessToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (token) await this.authService.logout(token);
    this.clearSessionCookies(res);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body() dto: RegisterDto) {
    await this.authService.register(dto);
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @Get('me')
  async me(@CurrentPerson() person: JwtPayload) {
    return person;
  }

  // Scaffold only — see ADR-005/ADR-006. Returns 501 until a Parish flips
  // `oauthLoginEnabled` on and a real Passport strategy is registered for
  // `provider`. Deliberately not wired to passport-google-oauth20 /
  // passport-facebook yet — no app registrations exist to authenticate against.
  @Public()
  @Get('oauth/:provider')
  async oauthRedirect() {
    const settings = await this.parishes.getActiveSettings();
    if (!settings.oauthLoginEnabled) {
      throw new NotImplementedException('OAuth login is not enabled for this parish yet');
    }
    throw new NotImplementedException('OAuth provider strategies are not registered yet');
  }
}
