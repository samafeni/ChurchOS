import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { youtubeIdFrom } from './youtube/youtube-title';
import { SermonReactionType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CommunicationsService } from '../communications/communications.service';
import { CreateSermonDto, UpdateSermonDto } from './dto/admin-sermon.dto';

const DOWNLOAD_LIMIT_PER_SERMON = 3;

@Injectable()
export class SermonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly communications: CommunicationsService,
  ) {}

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
      take: Math.min(Math.max(limit, 1), 1000),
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

  private async assertReactable(sermonId: string): Promise<{ allowReactions: boolean; allowComments: boolean; allowDownload: boolean }> {
    const sermon = await this.prisma.sermon.findUnique({ where: { id: sermonId } });
    if (!sermon || !sermon.isPublic) throw new NotFoundException('Sermon not found');
    return sermon;
  }

  // Toggle, not just add — reacting again with the same emoji removes it.
  async toggleReaction(sermonId: string, personId: string, type: SermonReactionType) {
    const sermon = await this.assertReactable(sermonId);
    if (!sermon.allowReactions) throw new ForbiddenException('Reactions are disabled for this sermon');

    const existing = await this.prisma.sermonReaction.findUnique({
      where: { sermonId_personId_type: { sermonId, personId, type } },
    });

    if (existing) {
      await this.prisma.sermonReaction.delete({ where: { id: existing.id } });
      return { reacted: false };
    }
    await this.prisma.sermonReaction.create({ data: { sermonId, personId, type } });
    return { reacted: true };
  }

  async listComments(sermonId: string) {
    return this.prisma.sermonComment.findMany({
      where: { sermonId },
      orderBy: { createdAt: 'desc' },
      include: { person: { select: { firstName: true, lastName: true, photoUrl: true } } },
    });
  }

  // "Appear immediately" (§10.7) — no moderation queue, unlike testimonies.
  async addComment(sermonId: string, personId: string, content: string) {
    const sermon = await this.assertReactable(sermonId);
    if (!sermon.allowComments) throw new ForbiddenException('Comments are disabled for this sermon');
    return this.prisma.sermonComment.create({ data: { sermonId, personId, content } });
  }

  async toggleFavorite(sermonId: string, personId: string) {
    await this.assertReactable(sermonId);
    const existing = await this.prisma.sermonFavorite.findUnique({
      where: { sermonId_personId: { sermonId, personId } },
    });
    if (existing) {
      await this.prisma.sermonFavorite.delete({ where: { id: existing.id } });
      return { favorited: false };
    }
    await this.prisma.sermonFavorite.create({ data: { sermonId, personId } });
    return { favorited: true };
  }

  // Download URL signing against Bunny.net's API isn't wired yet — this
  // enforces the 3-per-member limit for real (the actual point of this
  // endpoint) and hands back the direct CDN path in the meantime.
  async requestDownload(sermonId: string, personId: string) {
    const sermon = await this.assertReactable(sermonId);
    if (!sermon.allowDownload) throw new ForbiddenException('Downloads are disabled for this sermon');

    const priorDownloads = await this.prisma.sermonDownloadLog.count({ where: { sermonId, personId } });
    if (priorDownloads >= DOWNLOAD_LIMIT_PER_SERMON) {
      throw new ForbiddenException(`Download limit (${DOWNLOAD_LIMIT_PER_SERMON}) reached for this sermon`);
    }

    await this.prisma.sermonDownloadLog.create({ data: { sermonId, personId } });
    return { remaining: DOWNLOAD_LIMIT_PER_SERMON - priorDownloads - 1 };
  }

  async saveProgress(sermonId: string, personId: string, watchedSeconds: number) {
    return this.prisma.sermonProgress.upsert({
      where: { sermonId_personId: { sermonId, personId } },
      update: { watchedSeconds },
      create: { sermonId, personId, watchedSeconds },
    });
  }

  async findContinueWatching(personId: string) {
    return this.prisma.sermonProgress.findMany({
      where: { personId, sermon: { isPublic: true } },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      include: { sermon: { include: { series: true, speaker: true } } },
    });
  }

  async findFavorites(personId: string) {
    return this.prisma.sermonFavorite.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
      include: { sermon: { include: { series: true, speaker: true } } },
    });
  }

  // §11.8 — "Add sermon: Details → Bunny.net ID + notes → Series →
  // Settings → Publish." Created unpublished (isPublic true by default per
  // schema, but publishedAt null) so it sits ready without going live.
  async findAllAdmin() {
    return this.prisma.sermon.findMany({
      orderBy: { createdAt: 'desc' },
      include: { series: true, speaker: true },
    });
  }

  private videoFields(dto: { bunnyVideoId?: string; youtube?: string }) {
    if (dto.youtube !== undefined && dto.youtube.trim()) {
      const id = youtubeIdFrom(dto.youtube);
      if (!id) throw new BadRequestException('That YouTube link was not recognised.');
      return { youtubeVideoId: id, bunnyVideoId: null };
    }
    if (dto.bunnyVideoId?.trim()) return { bunnyVideoId: dto.bunnyVideoId.trim(), youtubeVideoId: null };
    return {};
  }

  async createAdmin(dto: CreateSermonDto) {
    const parishId = await this.parishes.getActiveParishId();
    const video = this.videoFields(dto);
    if (!video.youtubeVideoId && !video.bunnyVideoId) throw new BadRequestException('Add a YouTube link or a Bunny.net video id.');
    return this.prisma.sermon.create({
      data: {
        parishId,
        title: dto.title,
        ...video,
        notes: dto.notes,
        topic: dto.topic,
        seriesId: dto.seriesId,
        speakerId: dto.speakerId,
        allowDownload: dto.allowDownload ?? true,
        allowReactions: dto.allowReactions ?? true,
        allowComments: dto.allowComments ?? true,
        isPublic: dto.isPublic ?? true,
      },
    });
  }

  async updateAdmin(id: string, dto: UpdateSermonDto) {
    const { youtube: _y, bunnyVideoId: _b, ...rest } = dto;
    return this.prisma.sermon.update({ where: { id }, data: { ...rest, ...this.videoFields(dto) } });
  }

  // "On publish: email + SMS to all, auto-post to Facebook/Instagram/
  // TikTok" (§11.8) — the dispatch is Phase 13 (n8n) and social auto-post
  // is ADR-005-deferred; this flips publishedAt, the field everything
  // else keys off.
  // First publish tells the church (email + portal, for everyone who keeps
  // announcements on). Social auto-posting stays off (ADR-005).
  async publish(id: string) {
    const before = await this.prisma.sermon.findUniqueOrThrow({ where: { id }, include: { speaker: true } });
    const sermon = await this.prisma.sermon.update({ where: { id }, data: { publishedAt: before.publishedAt ?? new Date() } });
    if (!before.publishedAt) {
      const by = before.speaker?.name ? ` by ${before.speaker.name}` : '';
      const site = (process.env.FRONTEND_URL ?? '').replace(/\/$/, '');
      await this.communications.broadcastToEveryone(`New sermon: ${sermon.title}`, `A new sermon is ready to watch: ${sermon.title}${by}.\n\nWatch it here: ${site}/watch/${sermon.id}`);
    }
    return sermon;
  }

  async listSeries() {
    return this.prisma.sermonSeries.findMany({ orderBy: { name: 'asc' } });
  }

  async createSeries(name: string, description?: string) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.sermonSeries.create({ data: { parishId, name, description } });
  }

  async listSpeakers() {
    return this.prisma.speaker.findMany({ orderBy: { name: 'asc' } });
  }

  async createSpeaker(name: string, bio?: string) {
    return this.prisma.speaker.create({ data: { name, bio } });
  }
}
