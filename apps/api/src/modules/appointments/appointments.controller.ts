import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Header, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto, RespondAppointmentDto, SetAvailabilityDto } from './dto/create-appointment.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Public()
  @Get('availability')
  async availability() {
    return this.appointmentsService.findAvailability();
  }

  @Public()
  @Get('slots')
  async slots() {
    return this.appointmentsService.freeSlots();
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  async book(@Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.book(dto);
  }

  // "Add to calendar" link in the confirmation email. The id is a random
  // UUID and the file holds only the time and place.
  @Public()
  @Get(':id/calendar.ics')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="appointment.ics"')
  async calendar(@Param('id') id: string) {
    return this.appointmentsService.calendarFile(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get()
  async list() {
    return this.appointmentsService.listAdmin();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/respond')
  async respond(@Param('id') id: string, @Body() dto: RespondAppointmentDto) {
    return this.appointmentsService.respond(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Put('availability')
  async setAvailability(@Body() dto: SetAvailabilityDto) {
    return this.appointmentsService.setAvailability(dto);
  }
}
