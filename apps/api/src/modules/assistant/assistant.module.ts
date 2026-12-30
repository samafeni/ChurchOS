import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { ClaudeClient } from './claude.client';
import { WhatsAppModule } from './whatsapp.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AppointmentsModule } from '../appointments/appointments.module';
import { PrayerModule } from '../prayer/prayer.module';
import { EventsModule } from '../events/events.module';
import { SermonsModule } from '../sermons/sermons.module';
import { PeopleModule } from '../people/people.module';
import { MailModule } from '../mail/mail.module';
import { ThanksgivingModule } from '../thanksgiving/thanksgiving.module';

@Module({
  imports: [WhatsAppModule, NotificationsModule, AppointmentsModule, PrayerModule, EventsModule, SermonsModule, PeopleModule, MailModule, ThanksgivingModule],
  controllers: [AssistantController],
  providers: [AssistantService, ClaudeClient],
  exports: [AssistantService],
})
export class AssistantModule {}
