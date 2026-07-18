import { Injectable } from '@nestjs/common';
import { TestimonyStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateTestimonyDto } from './dto/create-testimony.dto';

@Injectable()
export class TestimoniesService {
  constructor(private readonly prisma: PrismaService) {}

  // Goes into the moderation queue (status defaults to PENDING) — never
  // live until an admin approves/features it (§11.10).
  async create(dto: CreateTestimonyDto, personId?: string) {
    return this.prisma.testimony.create({
      data: {
        personId,
        type: dto.type,
        content: dto.content,
        videoUrl: dto.videoUrl,
        isAnonymous: dto.isAnonymous ?? false,
        sourcePrayerRequestId: dto.sourcePrayerRequestId,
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

    // "Anonymous: 'A member of RCCG Carlisle' — identity never revealed"
    // (§6.9) — enforced here, not left to the frontend to remember.
    return testimonies.map(({ person, ...t }) => ({
      ...t,
      displayName: t.isAnonymous || !person ? 'A member of RCCG Carlisle' : `${person.firstName} ${person.lastName}`,
    }));
  }

  async findMine(personId: string) {
    return this.prisma.testimony.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
