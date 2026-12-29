import { Module } from '@nestjs/common';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';
import { PhotoStorageService } from './photo-storage.service';
import { PeopleMergeService } from './people-merge.service';
import { ParishesModule } from '../parishes/parishes.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { FamiliesModule } from '../families/families.module';

@Module({
  imports: [ParishesModule, NotificationsModule, FamiliesModule],
  controllers: [PeopleController],
  providers: [PeopleService, PhotoStorageService, PeopleMergeService],
  exports: [PeopleService],
})
export class PeopleModule {}
