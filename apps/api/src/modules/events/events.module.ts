import { Module } from '@nestjs/common';
import { CommunicationsModule } from '../communications/communications.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [CommunicationsModule, NotificationsModule, ParishesModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
