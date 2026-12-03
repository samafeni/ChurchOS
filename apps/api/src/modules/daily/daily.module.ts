import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';
import { AppointmentsModule } from '../appointments/appointments.module';

@Module({
  imports: [EventsModule, NotificationsModule, AppointmentsModule],
  providers: [DailyJobsService],
})
export class DailyModule {}
