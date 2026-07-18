import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreatePrayerRequestDto } from './dto/create-prayer-request.dto';

@Injectable()
export class PrayerService {
  private readonly logger = new Logger(PrayerService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePrayerRequestDto, personId?: string) {
    const prayerRequest = await this.prisma.prayerRequest.create({
      data: {
        personId,
        category: dto.category,
        request: dto.request,
        isUrgent: dto.isUrgent ?? false,
        shareAnonymously: dto.shareAnonymously ?? false,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestPhone: dto.guestPhone,
      },
    });

    // "Urgent → immediate pastor SMS + email" (§6.8) is an n8n workflow
    // triggered through the `webhooks` module (ADR-008) — not built until
    // Phase 13. Logged here so an urgent request is at least visible
    // somewhere in the meantime, not silently dropped.
    if (prayerRequest.isUrgent) {
      this.logger.warn(`Urgent prayer request received (id=${prayerRequest.id}) — pastor alert not yet wired (Phase 13)`);
    }

    return prayerRequest;
  }
}
