import { Module } from '@nestjs/common';
import { MinistryTeamsController } from './ministry-teams.controller';
import { MinistryTeamsService } from './ministry-teams.service';

@Module({
  controllers: [MinistryTeamsController],
  providers: [MinistryTeamsService],
  exports: [MinistryTeamsService],
})
export class MinistryTeamsModule {}
