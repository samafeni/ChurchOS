import { Module } from '@nestjs/common';
import { MinistryTeamsController } from './ministry-teams.controller';
import { MinistryTeamsService } from './ministry-teams.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [ParishesModule],
  controllers: [MinistryTeamsController],
  providers: [MinistryTeamsService],
  exports: [MinistryTeamsService],
})
export class MinistryTeamsModule {}
