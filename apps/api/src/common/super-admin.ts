import { PrismaService } from '../database/prisma.service';

// Fresh check (not the token's cached roles) for Super Admin-only actions.
export async function isSuperAdmin(prisma: PrismaService, personId?: string): Promise<boolean> {
  if (!personId) return false;
  const role = await prisma.personRole.findFirst({ where: { personId, role: 'SUPER_ADMIN' }, select: { personId: true } });
  return !!role;
}
