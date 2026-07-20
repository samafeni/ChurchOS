import { Injectable, NotFoundException } from '@nestjs/common';
import { ParishSettings } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateParishDto, UpdateParishSettingsDto } from './dto/admin-parishes.dto';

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

  async findAll() {
    return this.prisma.parish.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async create(dto: CreateParishDto) {
    return this.prisma.parish.create({ data: { name: dto.name } });
  }

  async getSettingsById(parishId: string) {
    const settings = await this.prisma.parishSettings.findUnique({ where: { parishId } });
    if (!settings) throw new NotFoundException('Parish settings not found');
    return settings;
  }

  async updateSettingsById(parishId: string, dto: UpdateParishSettingsDto) {
    await this.getSettingsById(parishId);
    return this.prisma.parishSettings.update({ where: { parishId }, data: dto });
  }
}
