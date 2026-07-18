import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Public } from '../../common/decorators/public.decorator';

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
  @Post()
  async book(@Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.book(dto);
  }
}
