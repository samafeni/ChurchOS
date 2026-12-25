import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { ageOn } from '../reports/reports.service';

/** What a stored photo looks like on Person.photoUrl: never a usable link. */
export const PHOTO_PREFIX = 'photo:';
const HOUR = 60 * 60 * 1000;

const MAX_BYTES = 80 * 1024; // a 320×320 JPEG is usually 20–50 KB
const MAX_SIDE = 1024;

/** Width and height of a baseline or progressive JPEG, or null if it isn't one. */
export function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xd9 || marker === 0xda) return null; // end, or image data before a size
    const len = buf.readUInt16BE(i + 2);
    // SOF0–SOF15, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

/** "data:image/jpeg;base64,…" (or bare base64) → a checked JPEG. */
export function decodePhoto(image: unknown): Buffer {
  if (typeof image !== 'string' || !image) throw new BadRequestException('Please choose a photo.');
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image.trim()) ?? /^([A-Za-z0-9+/=]+)$/.exec(image.trim());
  if (!m) throw new BadRequestException('Please upload the photo as a JPEG.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > MAX_BYTES) throw new BadRequestException('That photo is too large. Please try again.');
  const size = jpegSize(buf);
  if (!size || !size.width || !size.height || size.width > MAX_SIDE || size.height > MAX_SIDE) {
    throw new BadRequestException('That file is not a photo we can use. Please try another.');
  }
  return buf;
}

// Profile photos: members upload their own (adults only); admins can take
// down an unsuitable one. Person.photoUrl only holds "photo:<token>"; every
// API answer turns that into a signed link that expires within two hours,
// and only for people allowed to see it (PhotoAccessInterceptor).
@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private sign(token: string, expires: number): string {
    const key = `photos:${this.config.get<string>('jwt.accessSecret') ?? ''}`;
    return createHmac('sha256', key).update(`${token}.${expires}`).digest('base64url').slice(0, 32);
  }

  /** A link that works until the end of the next hour (so browsers can cache it for a while). */
  signedUrl(stored: string, now = Date.now()): string | null {
    if (!stored.startsWith(PHOTO_PREFIX)) return null;
    const token = stored.slice(PHOTO_PREFIX.length);
    const expires = Math.ceil(now / HOUR) * HOUR + HOUR;
    return `/api/photos/${token}.jpg?e=${expires}&s=${this.sign(token, expires)}`;
  }

  /** True when the link was made by us and hasn't expired. */
  checkLink(token: string, e: string | undefined, s: string | undefined, now = Date.now()): boolean {
    const expires = Number(e);
    if (!Number.isFinite(expires) || expires < now || expires > now + 3 * HOUR || typeof s !== 'string') return false;
    const want = Buffer.from(this.sign(token, expires));
    const got = Buffer.from(s);
    return want.length === got.length && timingSafeEqual(want, got);
  }

  async setMine(personId: string, image: unknown) {
    const person = await this.prisma.person.findUnique({ where: { id: personId }, select: { isMinor: true, dateOfBirth: true } });
    if (!person) throw new NotFoundException('Account not found');
    const under18 = person.isMinor || (person.dateOfBirth ? ageOn(person.dateOfBirth, new Date()) < 18 : false);
    if (under18) throw new ForbiddenException('Profile photos are for members aged 18 and over.');
    const data = new Uint8Array(decodePhoto(image));
    const token = randomBytes(18).toString('base64url');
    const stored = `${PHOTO_PREFIX}${token}`;
    await this.prisma.$transaction([
      this.prisma.personPhoto.upsert({ where: { personId }, update: { token, data }, create: { personId, token, data } }),
      this.prisma.person.update({ where: { id: personId }, data: { photoUrl: stored } }),
    ]);
    return { id: personId, photoUrl: stored }; // signed on the way out
  }

  async remove(personId: string, byAdminId?: string) {
    await this.prisma.$transaction([
      this.prisma.personPhoto.deleteMany({ where: { personId } }),
      this.prisma.person.update({ where: { id: personId }, data: { photoUrl: null } }),
    ]);
    if (byAdminId) this.logger.log(`Photo of ${personId} removed by ${byAdminId}`);
    return { photoUrl: null };
  }

  async find(file: string, e?: string, s?: string): Promise<Buffer | null> {
    const m = /^([A-Za-z0-9_-]{24})\.jpg$/.exec(file);
    if (!m || !this.checkLink(m[1], e, s)) return null;
    const photo = await this.prisma.personPhoto.findUnique({ where: { token: m[1] }, select: { data: true } });
    return photo ? Buffer.from(photo.data) : null;
  }
}
