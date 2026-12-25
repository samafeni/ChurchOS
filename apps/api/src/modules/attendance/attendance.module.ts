import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { TeamsAttendanceService } from './teams-attendance.service';

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService, TeamsAttendanceService],
  exports: [AttendanceService, TeamsAttendanceService],
})
export class AttendanceModule {}
