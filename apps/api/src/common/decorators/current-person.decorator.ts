import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '../../modules/auth/jwt-payload.interface';

// Reads whatever JwtAuthGuard/JwtStrategy attached to the request. Undefined
// on @Public() routes that were called without a bearer token.
export const CurrentPerson = createParamDecorator((_: unknown, ctx: ExecutionContext): JwtPayload | undefined => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});
