import { AttendanceModule } from '../attendance/attendance.module';
import { QaModule } from '../qa/qa.module';
import { ThanksgivingModule } from '../thanksgiving/thanksgiving.module';
import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DailyJobsService } from './daily-jobs.service';
import { CommunityRemindersService } from './community-reminders.service';
import { CommunityPostsController } from './community-posts.controller';
import { AppointmentsModule } from '../appointments/appointments.module';
import { SermonsModule } from '../sermons/sermons.module';
import { FollowUpModule } from '../followup/followup.module';
import { GivingModule } from '../giving/giving.module';
import { AssistantModule } from '../assistant/assistant.module';
import { MinistryTeamsModule } from '../ministry-teams/ministry-teams.module';
import { WhatsAppModule } from '../assistant/whatsapp.module';

@Module({
  imports: [AttendanceModule, QaModule, ThanksgivingModule, EventsModule, NotificationsModule, AppointmentsModule, SermonsModule, FollowUpModule, GivingModule, AssistantModule, MinistryTeamsModule, WhatsAppModule],
  controllers: [CommunityPostsController],
  providers: [DailyJobsService, CommunityRemindersService],
})
export class DailyModule {}
