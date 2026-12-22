import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TestimonyStatus, TestimonyType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateTestimonyDto } from './dto/create-testimony.dto';
import { VideoStorageService } from './video-storage.service';

// Share live in church: the next six Sundays, up to three people each.
export const LIVE_SUNDAYS_AHEAD = 6;
export const LIVE_PER_SUNDAY = 3;
const ACTIVE: TestimonyStatus[] = ['PENDING', 'APPROVED', 'FEATURED'];

/** Today's date in the UK, as YYYY-MM-DD. */
function londonToday(now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
}

/** The next n Sundays after today (UK), as YYYY-MM-DD. */
export function upcomingSundays(n: number, now = new Date()): string[] {
  const d = new Date(`${londonToday(now)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (7 - d.getUTCDay() || 7));
  return Array.from({ length: n }, (_, i) => new Date(d.getTime() + i * 7 * 86400000).toISOString().slice(0, 10));
}

const MAX_FEATURED = 6;

@Injectable()
export class TestimoniesService {
  private readonly logger = new Logger(TestimoniesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly videos: VideoStorageService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  /** The Sundays someone can choose to share live, and which are full. */
  async liveSundays() {
    const dates = upcomingSundays(LIVE_SUNDAYS_AHEAD);
    const booked = await this.prisma.testimony.groupBy({
      by: ['liveSunday'],
      where: { type: TestimonyType.LIVE, status: { in: ACTIVE }, liveSunday: { in: dates.map((d) => new Date(`${d}T00:00:00Z`)) } },
      _count: { _all: true },
    });
    const count = new Map(booked.map((b) => [b.liveSunday!.toISOString().slice(0, 10), b._count._all]));
    return {
      videoUploads: this.videos.enabled,
      sundays: dates.map((date) => ({ date, taken: count.get(date) ?? 0, full: (count.get(date) ?? 0) >= LIVE_PER_SUNDAY })),
    };
  }

  createVideoUpload(mimeType: string) {
    return this.videos.createUploadUrl(mimeType);
  }

  async videoUrl(id: string) {
    const t = await this.getOrThrow(id);
    if (!t.videoBlobName) throw new NotFoundException('This testimony has no recorded video');
    return { url: await this.videos.readUrl(t.videoBlobName), mimeType: t.videoMimeType };
  }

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

    const content = dto.content?.trim() || undefined;
    const name = dto.name?.trim() || undefined;
    const email = dto.email?.trim().toLowerCase() || undefined;
    const phone = dto.phone?.trim() || undefined;
    const live = dto.type === TestimonyType.LIVE;
    // Someone standing up in church can't be anonymous.
    const isAnonymous = live ? false : !!dto.isAnonymous;

    // Visitors (no account) tell us who they are, unless anonymous.
    if (!personId && !isAnonymous) {
      if (!name) throw new BadRequestException('Please tell us your name.');
      if (!email && !phone) throw new BadRequestException('Please add a phone number or email so we can reach you.');
    }
    if (dto.isUnder18 && dto.type !== TestimonyType.WRITTEN && !dto.guardianConsent) {
      throw new BadRequestException('Please confirm your parent or guardian has agreed.');
    }

    let liveSunday: Date | undefined;
    let videoBlobName: string | undefined;
    let videoMimeType: string | undefined;
    if (dto.type === TestimonyType.WRITTEN) {
      if (!content || content.length < 20) throw new BadRequestException('Please write a few sentences about what God has done.');
    } else if (live) {
      const { sundays } = await this.liveSundays();
      const choice = sundays.find((s) => s.date === dto.liveSunday?.slice(0, 10));
      if (!choice) throw new BadRequestException('Please choose one of the Sundays shown.');
      if (choice.full) throw new ConflictException('That Sunday is now full. Please choose another.');
      if (personId && !phone && !email) {
        // Members are reached through their own account details.
      } else if (!phone && !email) {
        throw new BadRequestException('Please add a phone number so the pastor can confirm with you.');
      }
      liveSunday = new Date(`${choice.date}T00:00:00Z`);
    } else if (dto.type === TestimonyType.VIDEO) {
      if (dto.videoBlobName) {
        videoMimeType = await this.videos.verify(dto.videoBlobName);
        videoBlobName = dto.videoBlobName;
      } else if (!dto.videoUrl?.trim()) {
        throw new BadRequestException('Please record or choose your video first.');
      }
    }

    const created = await this.prisma.testimony.create({
      data: {
        personId,
        type: dto.type,
        content,
        videoUrl: dto.videoUrl?.trim() || undefined,
        videoBlobName,
        videoMimeType,
        liveSunday,
        isAnonymous,
        submitterName: name,
        submitterEmail: email,
        submitterPhone: phone,
        isUnder18: !!dto.isUnder18,
        guardianConsent: !!dto.guardianConsent,
        sourcePrayerRequestId,
      },
    });

    // Let the pastors know (never blocks the person's submission).
    const who = isAnonymous ? 'Someone (anonymous)' : name ?? (personId ? await this.personName(personId) : 'Someone');
    const what = live
      ? `would like to share their testimony live in church on Sunday ${liveSunday!.toISOString().slice(0, 10).split('-').reverse().join('/')}.`
      : dto.type === TestimonyType.VIDEO ? 'has sent a video testimony.' : 'has written a testimony.';
    const contact = !isAnonymous && (phone || email) ? `\nContact: ${[phone, email].filter(Boolean).join(' · ')}` : '';
    const frontend = this.config.get<string>('frontendUrl') ?? 'https://rccgcarlisle.org';
    this.notifications
      .alertPastors(live ? 'New request to share a testimony in church' : 'New testimony to review', `${who} ${what}${contact}`, `${frontend}/admin/testimonies`)
      .catch((err) => this.logger.warn(`Testimony alert failed: ${(err as Error).message}`));

    return { id: created.id, type: created.type, liveSunday: created.liveSunday, status: created.status };
  }

  private async personName(personId: string) {
    const p = await this.prisma.person.findUnique({ where: { id: personId }, select: { firstName: true, lastName: true } });
    return p ? `${p.firstName} ${p.lastName}` : 'A member';
  }

  // "Featured: 6 if available, 3 if less — auto-adjusts" (§6.9). The
  // homepage passes limit=3 for its own "2-3 featured" section (§6.2); the
  // full Testimony page (Phase 9) will pass 6.
  async findFeaturedPublic(limit = 6) {
    const testimonies = await this.prisma.testimony.findMany({
      where: { status: TestimonyStatus.FEATURED, content: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, type: true, content: true, isAnonymous: true, submitterName: true, createdAt: true, person: { select: { firstName: true, lastName: true } } },
    });

    // "Anonymous: 'A member of RCCG Carlisle Prayer Chapel' — identity never revealed"
    // (§6.9) — enforced here, not left to the frontend to remember. Only the
    // words and a display name leave the server: never contact details.
    return testimonies.map(({ person, submitterName, ...t }) => ({
      id: t.id,
      type: t.type,
      content: t.content,
      isAnonymous: t.isAnonymous,
      createdAt: t.createdAt,
      displayName: t.isAnonymous ? 'A member of RCCG Carlisle Prayer Chapel' : person ? `${person.firstName} ${person.lastName}` : submitterName ?? 'A member of RCCG Carlisle Prayer Chapel',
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
      include: { person: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } } },
    });
  }

  private async getOrThrow(id: string) {
    const testimony = await this.prisma.testimony.findUnique({ where: { id } });
    if (!testimony) throw new NotFoundException('Testimony not found');
    return testimony;
  }

  async approve(id: string) {
    const t = await this.getOrThrow(id);
    const updated = await this.prisma.testimony.update({
      where: { id },
      data: { status: TestimonyStatus.APPROVED, moderatedAt: new Date() },
    });
    // Live in church: let them know their Sunday is confirmed.
    if (t.type === TestimonyType.LIVE && t.liveSunday && t.status !== TestimonyStatus.APPROVED) {
      const person = t.personId ? await this.prisma.person.findUnique({ where: { id: t.personId }, select: { id: true, email: true, firstName: true, phone: true } }) : null;
      const email = t.submitterEmail ?? person?.email;
      const firstName = (t.submitterName ?? person?.firstName ?? '').split(' ')[0];
      const date = t.liveSunday.toISOString().slice(0, 10).split('-').reverse().join('/');
      const body = `Your request to share your testimony in church has been confirmed for Sunday ${date}. Please let one of the ushers know when you arrive. We look forward to hearing what God has done!`;
      if (email) {
        await this.notifications
          .sendMessage({ id: person?.id, email, firstName }, `Your testimony: Sunday ${date} is confirmed`, body, 'testimony.live-confirmed')
          .catch((err) => this.logger.warn(`Live testimony confirmation failed: ${(err as Error).message}`));
      }
      if (person?.id) await this.notifications.notifyPortal([person.id], 'ANNOUNCEMENT', `Sunday ${date} is confirmed`, body);
    }
    return updated;
  }

  // "Feature on homepage (max 6)" (§11.10) — 409 once the cap is reached,
  // an admin must un-feature one first (no eviction/rotation logic here).
  async feature(id: string) {
    const t = await this.getOrThrow(id);
    // The website shows words only: live and video testimonies are approved instead.
    if (!t.content?.trim()) throw new BadRequestException('Only written testimonies can be featured on the website. Approve this one instead.');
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
