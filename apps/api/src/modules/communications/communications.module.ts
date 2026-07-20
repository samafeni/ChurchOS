import { Module } from '@nestjs/common';
import { CommunicationsController } from './communications.controller';
import { CommunicationsService } from './communications.service';
import { PeopleModule } from '../people/people.module';
import { MinistryTeamsModule } from '../ministry-teams/ministry-teams.module';

@Module({
  imports: [PeopleModule, MinistryTeamsModule],
  controllers: [CommunicationsController],
  providers: [CommunicationsService],
  exports: [CommunicationsService],
})
export class CommunicationsModule {}
