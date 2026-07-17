import { SetMetadata } from '@nestjs/common';
import { RoleName } from '@prisma/client';

export const ROLES_KEY = 'roles';

// 'SELF' and 'TEAM_HOD' aren't RoleName enum values — they're resource-scoped
// checks RolesGuard resolves per-request. Mirrors the `x-roles` vendor
// extension in docs/api/openapi.yaml exactly (minus PUBLIC, which is @Public()).
export type RoleOrScope = RoleName | 'SELF' | 'TEAM_HOD';

export const Roles = (...roles: RoleOrScope[]) => SetMetadata(ROLES_KEY, roles);
