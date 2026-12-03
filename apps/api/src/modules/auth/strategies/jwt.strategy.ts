import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwt.accessSecret'),
    });
  }

  // Whatever this returns becomes `request.user` — kept to exactly the JWT
  // payload shape so guards never have to guess what's on it.
  //
  // The 2FA-pending loginToken and the password-reset token are signed with
  // the same secret as access tokens, so a valid signature alone is not
  // enough: without this check either one could be sent as a Bearer token
  // and used as a full login (skipping the 2FA code). Only genuine access
  // tokens carry `roles` and never carry `purpose`.
  async validate(payload: JwtPayload & { purpose?: unknown }): Promise<JwtPayload> {
    if (payload.purpose !== undefined || !Array.isArray(payload.roles)) {
      throw new UnauthorizedException('Invalid access token');
    }
    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles,
      ...(payload.staffSetupRequired ? { staffSetupRequired: true } : {}),
    };
  }
}
