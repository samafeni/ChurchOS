import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { from, Observable, switchMap } from 'rxjs';
import { PrismaService } from '../../database/prisma.service';
import type { JwtPayload } from '../auth/jwt-payload.interface';
import { PhotosService, PHOTO_PREFIX } from './photos.service';

const STAFF = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'];
type Viewer = { id: string; staff: boolean };
type Found = { obj: Record<string, unknown>; ownerId: string | null };

// Profile photos are private. Every API answer passes through here: a stored
// photo ("photo:…") becomes a signed link that expires within two hours,
// only when the person asking may see it; otherwise it's removed. Who may
// see a photo (as the church decided):
//   - the person themself and their own household;
//   - anyone who shares a fellowship or department with them (members,
//     heads, unit leaders and the group's Minister in Charge);
//   - church admins (Admin, Minister in Charge, Super Admin).
// Nobody else, and nothing on the public website.
@Injectable()
export class PhotoAccessInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const user = ctx.switchToHttp().getRequest()?.user as JwtPayload | undefined;
    const viewer: Viewer | null = user?.sub
      ? { id: user.sub, staff: !user.staffSetupRequired && (user.roles ?? []).some((r) => STAFF.includes(r)) }
      : null;
    return next.handle().pipe(switchMap((body) => from(this.apply(body, viewer))));
  }

  async apply(body: unknown, viewer: Viewer | null): Promise<unknown> {
    const found: Found[] = [];
    collect(body, found, 0);
    if (!found.length) return body;
    let circle: Set<string> | null = null;
    for (const f of found) {
      let ok = !!viewer && (viewer.staff || f.ownerId === viewer.id);
      if (!ok && viewer && f.ownerId) {
        circle ??= await this.circle(viewer.id);
        ok = circle.has(f.ownerId);
      }
      f.obj.photoUrl = ok ? this.photos.signedUrl(f.obj.photoUrl as string) : null;
    }
    return body;
  }

  /** Everyone whose photo this person may see: their household and group-mates. */
  async circle(personId: string): Promise<Set<string>> {
    const ids = new Set<string>([personId]);
    const me = await this.prisma.person.findUnique({ where: { id: personId }, select: { familyId: true } });
    const [mine, overseen, household] = await Promise.all([
      this.prisma.teamMembership.findMany({ where: { personId }, select: { teamId: true } }),
      this.prisma.teamOverseer.findMany({ where: { personId }, select: { teamId: true } }),
      me?.familyId ? this.prisma.person.findMany({ where: { familyId: me.familyId }, select: { id: true } }) : Promise.resolve([]),
    ]);
    household.forEach((p) => ids.add(p.id));
    const teamIds = [...new Set([...mine, ...overseen].map((t) => t.teamId))];
    if (teamIds.length) {
      const [members, overseers] = await Promise.all([
        this.prisma.teamMembership.findMany({ where: { teamId: { in: teamIds } }, select: { personId: true } }),
        this.prisma.teamOverseer.findMany({ where: { teamId: { in: teamIds } }, select: { personId: true } }),
      ]);
      members.forEach((m) => ids.add(m.personId));
      overseers.forEach((o) => ids.add(o.personId));
    }
    return ids;
  }
}

/** Finds every object carrying a stored photo, and whose photo it is. */
export function collect(node: unknown, out: Found[], depth: number): void {
  if (depth > 12 || node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collect(item, out, depth + 1);
    return;
  }
  if (node instanceof Date || Buffer.isBuffer(node)) return;
  const proto = Object.getPrototypeOf(node);
  if (proto !== Object.prototype && proto !== null) return;
  const obj = node as Record<string, unknown>;
  // Only members' stored photos; other pictures (e.g. a sermon speaker's
  // public photo) pass through untouched.
  if (typeof obj.photoUrl === 'string' && obj.photoUrl.startsWith(PHOTO_PREFIX)) {
    const owner = typeof obj.id === 'string' ? obj.id : typeof obj.personId === 'string' ? obj.personId : null;
    out.push({ obj, ownerId: owner });
  }
  for (const v of Object.values(obj)) collect(v, out, depth + 1);
}
