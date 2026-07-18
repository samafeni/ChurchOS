import { Injectable } from '@nestjs/common';
import { AppointmentMode } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
  ) {}

  async findAvailability() {
    return this.prisma.appointmentAvailability.findMany({ orderBy: { dayOfWeek: 'asc' } });
  }

  // Teams-link generation (online) needs Microsoft Graph, not wired yet —
  // that and the Pastor's admin-calendar confirmation step (§12.1) are
  // Phase 11 territory. This just creates the request at REQUESTED status.
  async book(dto: CreateAppointmentDto) {
    const parishId = await this.parishes.getActiveParishId();
    let venue: string | undefined;
    if (dto.mode === AppointmentMode.IN_PERSON) {
      const settings = await this.parishes.getActiveSettings();
      venue = settings.address;
    }

    return this.prisma.appointment.create({
      data: {
        parishId,
        mode: dto.mode,
        scheduledAt: new Date(dto.scheduledAt),
        venue,
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestPhone: dto.guestPhone,
      },
    });
  }
}
