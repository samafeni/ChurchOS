import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';
import { AppointmentsModule } from '../appointments/appointments.module';
import { SermonsModule } from '../sermons/sermons.module';
import { FollowUpModule } from '../followup/followup.module';

@Module({
  imports: [EventsModule, NotificationsModule, AppointmentsModule, SermonsModule, FollowUpModule],
  providers: [DailyJobsService],
})
export class DailyModule {}
