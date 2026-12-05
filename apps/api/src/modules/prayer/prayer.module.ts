import { Module } from '@nestjs/common';
import { PrayerController } from './prayer.controller';
import { PrayerService } from './prayer.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { FollowUpModule } from '../followup/followup.module';

@Module({
  imports: [NotificationsModule, FollowUpModule],
  controllers: [PrayerController],
  providers: [PrayerService],
  exports: [PrayerService],
})
export class PrayerModule {}
