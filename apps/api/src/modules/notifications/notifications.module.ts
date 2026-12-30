import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { AlertsService } from './alerts.service';
import { PushController } from './push.controller';
import { PushService } from './push.service';

@Module({
  controllers: [NotificationsController, PushController],
  providers: [NotificationsService, AlertsService, PushService],
  exports: [NotificationsService, AlertsService, PushService],
})
export class NotificationsModule {}
