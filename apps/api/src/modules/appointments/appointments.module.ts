import { Module } from '@nestjs/common';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { ParishesModule } from '../parishes/parishes.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WhatsAppModule } from '../assistant/whatsapp.module';

@Module({
  imports: [ParishesModule, NotificationsModule, WhatsAppModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
