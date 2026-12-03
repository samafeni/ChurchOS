import { Module } from '@nestjs/common';
import { CommunicationsModule } from '../communications/communications.module';
import { SermonsController } from './sermons.controller';
import { SermonsService } from './sermons.service';
import { YoutubeSyncService } from './youtube/youtube-sync.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [CommunicationsModule, ParishesModule],
  controllers: [SermonsController],
  providers: [SermonsService, YoutubeSyncService],
  exports: [SermonsService, YoutubeSyncService],
})
export class SermonsModule {}
