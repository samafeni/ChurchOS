import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      // Optional auth: a handful of @Public() routes (prayer requests,
      // testimonies, contact/feedback) serve both anonymous guests and
      // logged-in members submitting from the portal — the latter want
      // personId attached so "my requests" can find the record again
      // later. Attempt validation so CurrentPerson() is populated when a
      // valid bearer token IS sent, but never block the request either way.
      try {
        await super.canActivate(context);
      } catch {
        // No/invalid token on a public route is not an error — that's
        // just an anonymous caller.
      }
      return true;
    }

    return super.canActivate(context) as Promise<boolean>;
  }
}
