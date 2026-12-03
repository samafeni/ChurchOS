import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { MinistryTeamsController } from './ministry-teams.controller';
import { MinistryTeamsService } from './ministry-teams.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [NotificationsModule, ParishesModule],
  controllers: [MinistryTeamsController],
  providers: [MinistryTeamsService],
  exports: [MinistryTeamsService],
})
export class MinistryTeamsModule {}
