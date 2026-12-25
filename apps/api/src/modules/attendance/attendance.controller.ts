import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import { TeamsAttendanceService } from './teams-attendance.service';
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
  constructor(
    private readonly attendance: AttendanceService,
    private readonly teams: TeamsAttendanceService,
  ) {}

  @Get()
  async list(@Query('limit') limit?: string) {
    return this.attendance.list(limit ? parseInt(limit, 10) : undefined);
  }

  @Put()
  async save(@Body() dto: SaveAttendanceDto, @CurrentPerson() person: JwtPayload) {
    return this.attendance.save(dto, person.sub);
  }

  /** Whether the Teams attendance report can be read (Microsoft 365 set up). */
  @Get('teams')
  teamsStatus() {
    return { configured: this.teams.isConfigured };
  }

  /** Read the Teams attendance report for a day (default today) and save it. */
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('teams')
  async captureTeams(@Body() body: { date?: string }, @CurrentPerson() person: JwtPayload) {
    const date = (body?.date || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Please check the date.');
    try {
      const r = await this.teams.capture(date, person.sub);
      if (!r) throw new BadRequestException('No Teams meeting ended on that day yet. The report appears a few minutes after the meeting ends.');
      return r;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException((err as Error).message);
    }
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.attendance.remove(id, person.sub);
  }
}
