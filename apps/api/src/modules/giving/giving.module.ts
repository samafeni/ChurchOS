import { Module } from '@nestjs/common';
import { GivingController } from './giving.controller';
import { GivingService } from './giving.service';
import { ParishesModule } from '../parishes/parishes.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BankGivingService } from './bank-giving.service';
import { XeroService } from './xero.service';

@Module({
  imports: [ParishesModule, NotificationsModule],
  controllers: [GivingController],
  providers: [GivingService, BankGivingService, XeroService],
  exports: [GivingService, XeroService],
})
export class GivingModule {}
