import { Injectable, NotFoundException } from '@nestjs/common';
import { FeedbackStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFeedbackDto, personId?: string) {
    return this.prisma.feedback.create({
      data: {
        personId,
        type: dto.type,
        content: dto.content,
        isAnonymous: dto.isAnonymous ?? false,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
      },
    });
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
