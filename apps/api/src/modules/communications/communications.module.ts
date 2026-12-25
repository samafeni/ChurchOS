import { Module } from '@nestjs/common';
import { CommunicationsController } from './communications.controller';
import { CommunicationsService } from './communications.service';
import { PeopleModule } from '../people/people.module';
import { MinistryTeamsModule } from '../ministry-teams/ministry-teams.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WhatsAppModule } from '../assistant/whatsapp.module';

@Module({
  imports: [PeopleModule, MinistryTeamsModule, NotificationsModule, WhatsAppModule],
  controllers: [CommunicationsController],
  providers: [CommunicationsService],
  exports: [CommunicationsService],
})
export class CommunicationsModule {}
