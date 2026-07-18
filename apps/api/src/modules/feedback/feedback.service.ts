import { Injectable } from '@nestjs/common';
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
}
