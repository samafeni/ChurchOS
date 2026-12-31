import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { WhatsAppModule } from '../assistant/whatsapp.module';
import { QaController } from './qa.controller';
import { QaService } from './qa.service';
import { QaExcellenceController } from './qa-excellence.controller';
import { QaExcellenceService } from './qa-excellence.service';
import { QaOrderController } from './qa-order.controller';
import { QaOrderService } from './qa-order.service';

@Module({
  imports: [NotificationsModule, WhatsAppModule],
  controllers: [QaOrderController, QaController, QaExcellenceController],
  providers: [QaService, QaExcellenceService, QaOrderService],
  exports: [QaService, QaExcellenceService],
})
export class QaModule {}
