import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';
import { AppointmentsModule } from '../appointments/appointments.module';
import { SermonsModule } from '../sermons/sermons.module';

@Module({
  imports: [EventsModule, NotificationsModule, AppointmentsModule, SermonsModule],
  providers: [DailyJobsService],
})
export class DailyModule {}
