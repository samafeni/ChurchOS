import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { ParishesService } from '../../parishes/parishes.service';
import { CommunicationsService } from '../../communications/communications.service';
import { cleanTitle, parseTitleDate, seriesFor, speakerFor } from './youtube-title';
import { church } from '@churchos/church-config';

const CHANNEL_ID = church.youtubeChannelId; // the church's own channel
const MIN_SECONDS = 10 * 60; // shorter uploads are test streams or clips

interface FeedEntry {
  id: string;
  title: string;
  published: Date;
}

// Keeps the sermon archive in step with the church's YouTube channel.
// Every few hours it reads the channel's public feed (latest 15 uploads,
// no API key needed). Recordings of 10 minutes or more are added to the
// archive and announced; anything it can't measure is added unpublished
// for an admin to check.
@Injectable()
export class YoutubeSyncService {
  private readonly logger = new Logger(YoutubeSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly communications: CommunicationsService,
    private readonly config: ConfigService,
  ) {}

  async sync(): Promise<{ added: number; skipped: number }> {
    const channel = this.config.get<string>('youtubeChannelId') || CHANNEL_ID;
    const feed = await this.fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel}`);
    if (!feed) return { added: 0, skipped: 0 };

    const entries = parseFeed(feed);
    const known = new Set(
      (await this.prisma.sermon.findMany({ where: { youtubeVideoId: { in: entries.map((e) => e.id) } }, select: { youtubeVideoId: true } })).map(
        (s) => s.youtubeVideoId,
      ),
    );
    const parishId = await this.parishes.getActiveParishId();
    let added = 0;
    let skipped = 0;

    for (const e of entries.filter((x) => !known.has(x.id))) {
      const seconds = await this.lengthSeconds(e.id);
      if (seconds !== null && seconds < MIN_SECONDS) {
        skipped++;
        continue; // test stream, clip, or an upcoming live that hasn't happened yet
      }
      const seriesName = seriesFor(e.title);
      const speakerName = speakerFor(e.title);
      const series = await this.prisma.sermonSeries.findFirst({ where: { parishId, name: seriesName } });
      const speaker = speakerName ? await this.prisma.speaker.findFirst({ where: { name: speakerName } }) : null;
      const publish = seconds !== null;

      const sermon = await this.prisma.sermon.create({
        data: {
          parishId,
          title: cleanTitle(e.title, seriesName),
          youtubeVideoId: e.id,
          durationSeconds: seconds,
          seriesId: series?.id,
          speakerId: speaker?.id,
          allowDownload: false,
          allowComments: false,
          publishedAt: publish ? (parseTitleDate(e.title) ?? e.published) : null,
        },
      });
      added++;
      if (publish) {
        await this.communications.broadcastToEveryone(
          `New sermon: ${sermon.title}`,
          `A new message is ready to watch: ${sermon.title}.\n\nWatch it here: ${(this.config.get<string>('frontendUrl') ?? '').replace(/\/$/, '')}/watch/${sermon.id}`,
        );
      }
    }
    if (added || skipped) this.logger.log(`YouTube sync: ${added} added, ${skipped} skipped`);
    return { added, skipped };
  }

  // Best effort: the watch page carries the length. null = couldn't tell.
  private async lengthSeconds(id: string): Promise<number | null> {
    const html = await this.fetchText(`https://www.youtube.com/watch?v=${id}&hl=en`);
    const m = html?.match(/"lengthSeconds":"(\d+)"/);
    return m ? Number(m[1]) : null;
  }

  private async fetchText(url: string): Promise<string | null> {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { 'Accept-Language': 'en-GB' } });
      return res.ok ? await res.text() : null;
    } catch (err) {
      this.logger.warn(`Could not reach YouTube (${(err as Error).message})`);
      return null;
    }
  }
}

export function parseFeed(xml: string): FeedEntry[] {
  const entries: FeedEntry[] = [];
  for (const block of xml.split('<entry>').slice(1)) {
    const id = block.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
    const title = block.match(/<title>([^<]*)<\/title>/)?.[1];
    const published = block.match(/<published>([^<]+)<\/published>/)?.[1];
    if (id && title) entries.push({ id, title: decode(title), published: published ? new Date(published) : new Date() });
  }
  return entries;
}

function decode(s: string) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
