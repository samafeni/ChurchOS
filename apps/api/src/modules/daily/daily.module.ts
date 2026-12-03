import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';

@Module({
  imports: [EventsModule, NotificationsModule],
  providers: [DailyJobsService],
})
export class DailyModule {}
