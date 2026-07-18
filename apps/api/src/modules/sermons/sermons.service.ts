import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class SermonsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByIdPublic(id: string) {
    const sermon = await this.prisma.sermon.findUnique({
      where: { id },
      include: { series: true, speaker: true },
    });
    if (!sermon || !sermon.isPublic || !sermon.publishedAt) {
      throw new NotFoundException('Sermon not found');
    }
    return sermon;
  }

  async findPublishedPublic(limit = 10) {
    return this.prisma.sermon.findMany({
      where: { isPublic: true, publishedAt: { not: null } },
      orderBy: { publishedAt: 'desc' },
      take: limit,
      include: { series: true, speaker: true },
    });
  }

  // ADR-004: live status is a stub until Phase 13 wires the YouTube Data
  // API poll — always reports not-live for now, but the "latest VOD" half
  // is real, so the homepage's Watch section still has honest content to
  // fall back to.
  async getLiveStatus() {
    const latest = await this.prisma.sermon.findFirst({
      where: { isPublic: true, publishedAt: { not: null } },
      orderBy: { publishedAt: 'desc' },
    });

    return {
      isLive: false,
      youtubeVideoId: null as string | null,
      latestVodSermonId: latest?.id ?? null,
    };
  }
}
