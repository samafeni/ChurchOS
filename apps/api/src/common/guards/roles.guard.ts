import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service';
import { ROLES_KEY, RoleOrScope } from '../decorators/roles.decorator';
import { JwtPayload } from '../../modules/auth/jwt-payload.interface';

// Runs after JwtAuthGuard. Checks are OR'd — matching the openapi.yaml
// convention of e.g. `x-roles: [ADMIN, SUPER_ADMIN, SELF]` meaning any one
// of those is sufficient, not all of them.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RoleOrScope[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No @Roles() on the route: JwtAuthGuard having already required a valid
    // token is the only gate. Restrict further with @Roles() as needed.
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user: JwtPayload | undefined = request.user;
    if (!user) return false;

    for (const requirement of required) {
      if (requirement === 'SELF') {
        const resourceId = request.params?.id;
        if (resourceId && resourceId === user.sub) return true;
        continue;
      }

      if (requirement === 'TEAM_HOD') {
        const teamId = request.params?.id;
        if (!teamId) continue;
        const membership = await this.prisma.teamMembership.findUnique({
          where: { teamId_personId: { teamId, personId: user.sub } },
        });
        if (membership?.isHod) return true;
        continue;
      }

      if (user.roles.includes(requirement)) return true;
    }

    return false;
  }
}
