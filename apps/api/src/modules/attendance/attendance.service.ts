import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { SaveAttendanceDto } from './dto/save-attendance.dto';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private async parishId() {
    const settings = await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } });
    return settings.parishId;
  }

  async list(limit = 40) {
    return this.prisma.attendanceRecord.findMany({ orderBy: [{ date: 'desc' }, { service: 'asc' }], take: Math.min(limit, 200) });
  }

  // One record per meeting (date + service). Saving the same meeting again
  // corrects it rather than adding a second count.
  async save(dto: SaveAttendanceDto, actorPersonId: string) {
    const date = new Date(`${dto.date.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Please check the date.');
    if (date.getTime() > Date.now() + 24 * 3600 * 1000) throw new BadRequestException('That date is in the future.');
    const parishId = await this.parishId();
    const service = dto.service.trim();
    const counts = {
      men: dto.men,
      women: dto.women,
      teens: dto.teens,
      children: dto.children,
      unidentified: dto.unidentified ?? 0,
      total: dto.men + dto.women + dto.teens + dto.children + (dto.unidentified ?? 0),
      sundaySchool: dto.sundaySchool ?? null,
      newComers: dto.newComers ?? null,
      newConverts: dto.newConverts ?? null,
      notes: dto.notes?.trim() || null,
      enteredById: actorPersonId,
    };
    const record = await this.prisma.attendanceRecord.upsert({
      where: { parishId_date_service: { parishId, date, service } },
      create: { parishId, date, service, ...counts },
      update: counts,
    });
    await this.prisma.auditLog.create({
      data: { parishId, actorPersonId, action: 'attendance.saved', entityType: 'AttendanceRecord', entityId: record.id, afterJson: { date: dto.date.slice(0, 10), service, total: counts.total } },
    });
    return record;
  }

  async remove(id: string, actorPersonId: string) {
    const record = await this.prisma.attendanceRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Attendance record not found');
    await this.prisma.attendanceRecord.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: { parishId: record.parishId, actorPersonId, action: 'attendance.deleted', entityType: 'AttendanceRecord', entityId: id, beforeJson: { date: record.date.toISOString().slice(0, 10), service: record.service, total: record.total } },
    });
    return { deleted: true };
  }
}
