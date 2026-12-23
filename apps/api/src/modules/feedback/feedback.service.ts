import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FeedbackStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { church } from '@churchos/church-config';

const TOPIC: Record<string, string> = { GENERAL: 'General', SERMON: 'Sunday service or sermon', EVENT: 'An event', TRAINING: 'Training', PORTAL: 'Website or portal' };

@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  async create(dto: CreateFeedbackDto, personId?: string) {
    const created = await this.prisma.feedback.create({
      data: {
        personId,
        type: dto.type,
        content: dto.content,
        isAnonymous: dto.isAnonymous ?? false,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
      },
    });
    // Let the pastors know; never blocks the person's submission. Anonymous
    // feedback stays anonymous in the alert too.
    const frontend = this.config.get<string>('frontendUrl') ?? church.siteUrl;
    const preview = dto.content.trim().slice(0, 300);
    this.notifications
      .alertPastors(`New feedback: ${TOPIC[dto.type] ?? 'General'}`, `${preview}${dto.content.trim().length > 300 ? '…' : ''}`, `${frontend}/admin/feedback`)
      .catch((err) => this.logger.warn(`Feedback alert failed: ${(err as Error).message}`));
    return { id: created.id, status: created.status };
  }

  // "identity hidden when anonymous — system enforced, no override" (§11.14)
  async findAll(status?: FeedbackStatus) {
    const feedback = await this.prisma.feedback.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      include: { person: { select: { id: true, firstName: true, lastName: true } } },
    });

    return feedback.map(({ isAnonymous, person, ...rest }) => ({
      ...rest,
      isAnonymous,
      person: isAnonymous ? null : person,
    }));
  }

  async updateStatus(id: string, status: FeedbackStatus) {
    const feedback = await this.prisma.feedback.findUnique({ where: { id } });
    if (!feedback) throw new NotFoundException('Feedback not found');

    return this.prisma.feedback.update({ where: { id }, data: { status } });
  }

  // Simplified for Phase 11: the Feedback model has no sermon/event/course
  // foreign key (only a free-text `type`), so this reports counts by type,
  // status, and sentiment rather than true per-item trends. Per-item
  // analytics would need a schema change to link Feedback to the specific
  // sermon/event/course it's about — flagged as a follow-up, not built here.
  async analytics() {
    const [byType, byStatus, bySentiment] = await Promise.all([
      this.prisma.feedback.groupBy({ by: ['type'], _count: true }),
      this.prisma.feedback.groupBy({ by: ['status'], _count: true }),
      this.prisma.feedback.groupBy({ by: ['sentiment'], _count: true }),
    ]);

    return { byType, byStatus, bySentiment };
  }
}
