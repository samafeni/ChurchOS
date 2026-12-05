import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { FollowUpService } from './follow-up.service';

@Module({
  imports: [NotificationsModule],
  providers: [FollowUpService],
  exports: [FollowUpService],
})
export class FollowUpModule {}
