import { Body, Controller, Delete, Get, Param, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import { SaveAttendanceDto } from './dto/save-attendance.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

// Ushers and protocol (Workers) enter the head-count after each meeting;
// admins can also remove a mistaken entry.
@ApiTags('Attendance')
@Roles('WORKER', 'ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get()
  async list(@Query('limit') limit?: string) {
    return this.attendance.list(limit ? parseInt(limit, 10) : undefined);
  }

  @Put()
  async save(@Body() dto: SaveAttendanceDto, @CurrentPerson() person: JwtPayload) {
    return this.attendance.save(dto, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.attendance.remove(id, person.sub);
  }
}
