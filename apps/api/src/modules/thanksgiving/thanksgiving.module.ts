import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { MailModule } from '../mail/mail.module';
import { WhatsAppModule } from '../assistant/whatsapp.module';
import { ThanksgivingController } from './thanksgiving.controller';
import { ThanksgivingService } from './thanksgiving.service';

@Module({
  imports: [NotificationsModule, MailModule, WhatsAppModule],
  controllers: [ThanksgivingController],
  providers: [ThanksgivingService],
  exports: [ThanksgivingService],
})
export class ThanksgivingModule {}
