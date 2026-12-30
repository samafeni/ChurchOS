import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ThanksgivingController } from './thanksgiving.controller';
import { ThanksgivingService } from './thanksgiving.service';

@Module({
  imports: [NotificationsModule],
  controllers: [ThanksgivingController],
  providers: [ThanksgivingService],
  exports: [ThanksgivingService],
})
export class ThanksgivingModule {}
