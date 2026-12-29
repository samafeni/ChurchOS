import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { QaController } from './qa.controller';
import { QaService } from './qa.service';
import { QaExcellenceController } from './qa-excellence.controller';
import { QaExcellenceService } from './qa-excellence.service';

@Module({
  imports: [NotificationsModule],
  controllers: [QaController, QaExcellenceController],
  providers: [QaService, QaExcellenceService],
  exports: [QaService, QaExcellenceService],
})
export class QaModule {}
