import { Injectable } from '@nestjs/common';
import { ParishSettings } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ParishesService {
  constructor(private readonly prisma: PrismaService) {}

  // Multi-parish is schema-wide but inactive (ADR-007) — there is exactly
  // one parish today, so "the active parish's settings" is unambiguous.
  // Revisit this the day multi-parish actually activates.
  async getActiveSettings(): Promise<ParishSettings> {
    return this.prisma.parishSettings.findFirstOrThrow();
  }

  async getActiveParishId(): Promise<string> {
    const settings = await this.getActiveSettings();
    return settings.parishId;
  }
}
