import { Module } from '@nestjs/common';
import { TestimoniesController } from './testimonies.controller';
import { TestimoniesService } from './testimonies.service';
import { VideoStorageService } from './video-storage.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [TestimoniesController],
  providers: [TestimoniesService, VideoStorageService],
  exports: [TestimoniesService],
})
export class TestimoniesModule {}
