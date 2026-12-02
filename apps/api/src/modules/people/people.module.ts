import { Module } from '@nestjs/common';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';
import { ParishesModule } from '../parishes/parishes.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [ParishesModule, NotificationsModule],
  controllers: [PeopleController],
  providers: [PeopleService],
  exports: [PeopleService],
})
export class PeopleModule {}
