import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { TestimonyStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateTestimonyDto } from './dto/create-testimony.dto';
import { church } from '@churchos/church-config';

const MAX_FEATURED = 6;

@Injectable()
export class TestimoniesService {
  constructor(private readonly prisma: PrismaService) {}

  // Goes into the moderation queue (status defaults to PENDING) — never
  // live until an admin approves/features it (§11.10).
  async create(dto: CreateTestimonyDto, personId?: string) {
    // Only link to a prayer request the person really made (or holds the
    // emailed link for); that link stops the "share your testimony" reminders.
    let sourcePrayerRequestId: string | undefined;
    if (dto.sourcePrayerRequestId && personId) {
      const own = await this.prisma.prayerRequest.findFirst({ where: { id: dto.sourcePrayerRequestId, personId }, select: { id: true } });
      sourcePrayerRequestId = own?.id;
    } else if (dto.prayerToken) {
      const byToken = await this.prisma.prayerRequest.findUnique({ where: { updateToken: dto.prayerToken }, select: { id: true } });
      sourcePrayerRequestId = byToken?.id;
    }
    return this.prisma.testimony.create({
      data: {
        personId,
        type: dto.type,
        content: dto.content,
        videoUrl: dto.videoUrl,
        isAnonymous: dto.isAnonymous ?? false,
        sourcePrayerRequestId,
      },
    });
  }

  // "Featured: 6 if available, 3 if less — auto-adjusts" (§6.9). The
  // homepage passes limit=3 for its own "2-3 featured" section (§6.2); the
  // full Testimony page (Phase 9) will pass 6.
  async findFeaturedPublic(limit = 6) {
    const testimonies = await this.prisma.testimony.findMany({
      where: { status: TestimonyStatus.FEATURED },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { person: { select: { firstName: true, lastName: true } } },
    });

    // "Anonymous: 'A member of <church name>' — identity never revealed"
    // (§6.9) — enforced here, not left to the frontend to remember.
    return testimonies.map(({ person, ...t }) => ({
      ...t,
      displayName: t.isAnonymous || !person ? `A member of ${church.name}` : `${person.firstName} ${person.lastName}`,
    }));
  }

  async findMine(personId: string) {
    return this.prisma.testimony.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllAdmin(status?: TestimonyStatus) {
    return this.prisma.testimony.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      include: { person: { select: { id: true, firstName: true, lastName: true } } },
    });
  }

  private async getOrThrow(id: string) {
    const testimony = await this.prisma.testimony.findUnique({ where: { id } });
    if (!testimony) throw new NotFoundException('Testimony not found');
    return testimony;
  }

  async approve(id: string) {
    await this.getOrThrow(id);
    return this.prisma.testimony.update({
      where: { id },
      data: { status: TestimonyStatus.APPROVED, moderatedAt: new Date() },
    });
  }

  // "Feature on homepage (max 6)" (§11.10) — 409 once the cap is reached,
  // an admin must un-feature one first (no eviction/rotation logic here).
  async feature(id: string) {
    await this.getOrThrow(id);
    const featuredCount = await this.prisma.testimony.count({ where: { status: TestimonyStatus.FEATURED } });
    if (featuredCount >= MAX_FEATURED) {
      throw new ConflictException(`Feature cap (${MAX_FEATURED}) reached`);
    }

    return this.prisma.testimony.update({
      where: { id },
      data: { status: TestimonyStatus.FEATURED, isFeatured: true, moderatedAt: new Date() },
    });
  }

  async reject(id: string) {
    await this.getOrThrow(id);
    return this.prisma.testimony.update({
      where: { id },
      data: { status: TestimonyStatus.REJECTED, moderatedAt: new Date() },
    });
  }

  async requestResubmission(id: string) {
    await this.getOrThrow(id);
    return this.prisma.testimony.update({
      where: { id },
      data: { status: TestimonyStatus.RESUBMISSION_REQUESTED, moderatedAt: new Date() },
    });
  }
}
