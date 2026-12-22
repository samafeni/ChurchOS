import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';
import { AppointmentsModule } from '../appointments/appointments.module';
import { SermonsModule } from '../sermons/sermons.module';
import { FollowUpModule } from '../followup/followup.module';
import { GivingModule } from '../giving/giving.module';
import { AssistantModule } from '../assistant/assistant.module';
import { MinistryTeamsModule } from '../ministry-teams/ministry-teams.module';

@Module({
  imports: [EventsModule, NotificationsModule, AppointmentsModule, SermonsModule, FollowUpModule, GivingModule, AssistantModule, MinistryTeamsModule],
  providers: [DailyJobsService],
})
export class DailyModule {}
